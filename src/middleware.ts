import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Middleware Edge — couche WAF + rate limiting global.
 *
 * 1. www → apex (canonique)
 * 2. Blocage des sondes d'attaque : chemins .env/.git/wp-admin/phpMyAdmin,
 *    traversée de répertoire, extensions inexistantes dans cette app (.php…)
 * 3. Blocage UA de scanners connus (sqlmap, nikto, nmap…)
 * 4. Rate limit global /api/* par IP (Map par isolat Edge — efficace contre
 *    les rafales ; les routes sensibles ont leurs limites DB dédiées)
 */

// Chemins purement hostiles pour une app Next.js — jamais légitimes ici.
const ATTACK_PATH_RE =
  /\/(\.env|\.git|\.svn|\.hg|wp-admin|wp-login|wp-content|wp-includes|phpmyadmin|pma|xmlrpc\.php|vendor\/|cgi-bin|\.aws|\.ssh|etc\/passwd)|\.(php[0-9]?|aspx?|jsp|cgi|pl|py|sh|bak|sql|mdb|env|ini|log|old|swp)($|\?)/i;

const BAD_UA_RE =
  /sqlmap|nikto|nmap|masscan|acunetix|nessus|openvas|wpscan|dirbuster|gobuster|hydra|metasploit|nuclei/i;

// Fenêtrage par isolat Edge (par instance) — anti-rafale réel.
const buckets = new Map<string, { count: number; reset: number }>();

function edgeRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || now > entry.reset) {
    if (buckets.size > 10_000) buckets.clear(); // anti-fuite mémoire
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

function reject(status: number, error: string) {
  return NextResponse.json(
    { error },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(status === 429 ? { "Retry-After": "60" } : {}),
      },
    },
  );
}

/* ---------- Sous-domaines produits ----------
 * ayebamail.ayeba.app/x → réécriture interne /mail/x      (URL inchangée)
 * mbongo.ayeba.app/x    → /mbongo/x
 * developer.ayeba.app   → /developers
 * studio.ayeba.app/x    → /studio/x
 * (mail.ayeba.app est réservé au tracking Brevo — la webmail vit sur
 *  ayebamail.)
 * Les chemins partagés (/connexion, /admin, /oauth, /api…) restent sur
 * l'apex — c'est là que vivent l'auth SSO et le back-office.
 * En dev : ayebamail.localhost / mbongo.localhost… (Chrome résout *.localhost).
 */

const ROOT_DOMAIN = (process.env.AYEBA_ROOT_DOMAIN || "ayeba.app").toLowerCase();

/** sous-domaine → produit (segment apex) */
const SUBDOMAINS: Record<string, string> = {
  ayebamail: "mail",
  mbongo: "mbongo",
  developer: "developers",
  developers: "developers",
  studio: "studio",
};

/** produit → sous-domaine canonique */
const CANONICAL_SUB: Record<string, string> = {
  mail: "ayebamail",
  mbongo: "mbongo",
  developers: "developer",
  studio: "studio",
};

/** Segments propres à chaque produit — résolus localement sur son sous-domaine. */
const PRODUCT_SEGS: Record<string, Set<string>> = {
  mail: new Set(["signin", "signup", "support"]),
  mbongo: new Set(["aide", "apropos", "conditions", "suppression"]),
  developers: new Set(["console", "docs", "policy"]),
  studio: new Set(["app"]),
};

/** Segments de premier niveau qui n'existent qu'à la racine (hors produits). */
const SHARED_ROOT = new Set([
  "connexion", "compte", "admin", "oauth", "ayebi", "droits", "legal",
  "marches", "mentions-legales", "omega", "opensearch", "privacy",
  "status", "suppression-compte", "telecharger", "terms", "browser-updates",
  "support",
]);

function apexUrl(request: NextRequest, hostNoPort: string) {
  const url = request.nextUrl.clone();
  if (hostNoPort.endsWith(".localhost")) url.host = `localhost:${url.port}`;
  else { url.host = ROOT_DOMAIN; url.protocol = "https:"; url.port = ""; }
  return url;
}

function subdomainOf(hostNoPort: string): string {
  if (hostNoPort.endsWith(`.${ROOT_DOMAIN}`)) {
    return hostNoPort.slice(0, hostNoPort.length - ROOT_DOMAIN.length - 1);
  }
  if (hostNoPort.endsWith(".localhost")) {
    return hostNoPort.slice(0, hostNoPort.length - ".localhost".length);
  }
  return "";
}

export function middleware(request: NextRequest) {
  // nextUrl.host reflète l'en-tête Host en prod — et reste lisible en test.
  const host = request.nextUrl.host;

  // 1. Canonique : www → apex HTTPS
  if (host.startsWith("www.")) {
    const url = request.nextUrl.clone();
    url.host = host.slice(4);
    url.protocol = "https:";
    return NextResponse.redirect(url, 308);
  }

  const path = request.nextUrl.pathname;
  const hostNoPort = host.split(":")[0].toLowerCase();
  const sub = subdomainOf(hostNoPort);
  const firstSeg = path.split("/")[1] || "";

  // ── Requête sur un sous-domaine produit ──────────────────────────
  if (sub && SUBDOMAINS[sub]) {
    const product = SUBDOMAINS[sub];
    const local = PRODUCT_SEGS[product] ?? new Set<string>();

    // L'API est partagée : mail.ayeba.app/api/* → même traitement.
    if (firstSeg === "api") {
      /* passe au pipeline normal (WAF + rate limit ci-dessous) */
    } else if (firstSeg === product) {
      // mail.ayeba.app/mail/x → /x (évite /mail/mail/x)
      const url = request.nextUrl.clone();
      url.pathname = path.slice(product.length + 1) || "/";
      return NextResponse.redirect(url, 308);
    } else if (CANONICAL_SUB[firstSeg] && firstSeg !== product) {
      // ayebamail.ayeba.app/mbongo/x → mbongo.ayeba.app/x (produit ≠)
      const url = request.nextUrl.clone();
      url.host = `${CANONICAL_SUB[firstSeg]}.${hostNoPort.slice(sub.length + 1)}`;
      url.pathname = path.slice(firstSeg.length + 1) || "/";
      return NextResponse.redirect(url, 308);
    } else if (SHARED_ROOT.has(firstSeg) && !local.has(firstSeg)) {
      // mail.ayeba.app/connexion → ayeba.app/connexion (SSO sur l'apex)
      return NextResponse.redirect(apexUrl(request, hostNoPort), 308);
    } else {
      // mail.ayeba.app/boite → réécriture interne /mail/boite
      const url = request.nextUrl.clone();
      url.pathname = `/${product}${path === "/" ? "" : path}`;
      const res = NextResponse.rewrite(url);
      res.headers.set("X-Ayeba-Edge", "1");
      return res;
    }
  } else if (sub && sub !== "www") {
    // Sous-domaine inconnu (DNS wildcard) → ramène à l'apex.
    return NextResponse.redirect(apexUrl(request, hostNoPort), 308);
  }

  // ── Canonique apex → sous-domaine (opt-in tant que le DNS n'est pas prêt)
  //    AYEBA_SUBDOMAIN_REDIRECT=1 : ayeba.app/mail/x → ayebamail.ayeba.app/x
  if (!sub && process.env.AYEBA_SUBDOMAIN_REDIRECT === "1" && CANONICAL_SUB[firstSeg] && firstSeg !== "api") {
    const target = CANONICAL_SUB[firstSeg];
    const url = request.nextUrl.clone();
    if (hostNoPort === "localhost" || hostNoPort === "127.0.0.1") {
      url.host = `${target}.localhost${url.port ? `:${url.port}` : ""}`;
    } else {
      url.host = `${target}.${ROOT_DOMAIN}`;
      url.protocol = "https:";
      url.port = "";
    }
    url.pathname = path.slice(firstSeg.length + 1) || "/";
    return NextResponse.redirect(url, 308);
  }
  const ua = request.headers.get("user-agent") || "";
  const ip = clientIp(request);

  // 2. WAF — sondes d'attaque : 404 silencieux (on ne confirme rien)
  if (ATTACK_PATH_RE.test(path) || path.includes("..")) {
    return reject(404, "not_found");
  }
  if (BAD_UA_RE.test(ua)) {
    return reject(403, "forbidden");
  }

  // 3. Rate limit global API — plafond large, les limites fines restent
  //    dans les routes (auth, mail, oauth…).
  if (path.startsWith("/api/")) {
    if (!edgeRateLimit(`api:${ip}`, 300, 60_000)) {
      return reject(429, "rate_limit_exceeded");
    }
    // Endpoints d'auth : plafond strict anti brute-force au niveau Edge aussi
    if (/^\/api\/(auth|mail\/signin|mail\/signup|admin\/auth|oauth\/token)/.test(path)) {
      if (!edgeRateLimit(`auth:${ip}`, 30, 60_000)) {
        return reject(429, "rate_limit_exceeded");
      }
    }
  }

  // 4. En-têtes de réponse ajoutés à la volée
  const res = NextResponse.next();
  res.headers.set("X-Ayeba-Edge", "1");
  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
