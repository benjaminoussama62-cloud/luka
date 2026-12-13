/**
 * Ayeba Mail Services — moteur de templates transactionnels.
 *
 * HTML « bulletproof » : tables imbriquées + styles 100 % inline — le seul
 * markup qui survive à Outlook desktop, Gmail mobile et les webmails.
 * Chaque type a une version texte (multipart/alternative) — exigence des
 * filtres anti-spam et accessibilité.
 *
 * Deux thèmes : « light » (défaut) et « dark » — pilotés par BRAND.theme.
 * TALA rend en dark gold (charte to-tala.com).
 */

export type TxLocale = "fr" | "en" | "ln" | "sw";
export type TxApp = "ayeba" | "tala" | "sombateka" | "omega" | "mbongo" | "mail" | "jemsa";
export type TxType =
  | "otp" | "verify" | "reset" | "receipt" | "invoice"
  | "alert" | "welcome" | "notification";

export type TxMessage = { subject: string; text: string; html: string };

type Brand = {
  name: string;
  color: string;
  /** Couleur du texte du bouton CTA (défaut blanc ; noir sur or TALA). */
  ctaText?: string;
  domain: string;
  icon?: string;
  theme: "light" | "dark";
  tagline: Record<TxLocale, string>;
};

const BRAND: Record<TxApp, Brand> = {
  ayeba:     { name: "Ayeba",     color: "#0A66FF", domain: "ayeba.app",     theme: "light", tagline: { fr: "L'écosystème numérique africain", en: "The African digital ecosystem", ln: "Ecosysteme ya Afrique", sw: "Mfumo wa kidijitali wa Afrika" } },
  mail:      { name: "Ayeba Mail", color: "#0A66FF", domain: "ayeba.app",     theme: "light", tagline: { fr: "Votre coffre de bout en bout", en: "Your end-to-end vault", ln: "Coffre nayo", sw: "Kisanduku chako" } },
  tala:      { name: "TALA",      color: "#E8B33D", ctaText: "#0a0a10", domain: "to-tala.com", icon: "https://to-tala.com/images/tala-icon.png", theme: "dark", tagline: { fr: "Regardez. Créez. Vivez.", en: "Watch. Create. Live.", ln: "TALA", sw: "TALA" } },
  sombateka: { name: "SombaTeka", color: "#2563EB", domain: "sombateka.com", theme: "light", tagline: { fr: "Le marché qui vous ressemble", en: "The marketplace made for you", ln: "SombaTeka", sw: "SombaTeka" } },
  omega:     { name: "OMEGA",     color: "#111827", domain: "omega-web.org", icon: "https://omega-web.org/icons/Icon-512.png", theme: "dark", tagline: { fr: "Lisez ce qui vous ressemble", en: "Read what feels like you", ln: "OMEGA", sw: "OMEGA" } },
  mbongo:    { name: "Mbongo",    color: "#047857", domain: "ayeba.app",     theme: "light", tagline: { fr: "Votre argent, maîtrisé", en: "Your money, mastered", ln: "Mbongo", sw: "Mbongo" } },
  jemsa:     { name: "Jemsa",     color: "#0891B2", domain: "jemsa.net",     theme: "light", tagline: { fr: "L'école congolaise en ligne", en: "Congolese school online", ln: "Jemsa", sw: "Jemsa" } },
};

/** Palette résolue selon le thème — toutes les briques lisent ces tokens. */
type Pal = {
  pageBg: string; cardBg: string; cardBorder: string;
  text: string; strong: string; muted: string; faint: string;
  infoBg: string; infoBorder: string; infoText: string;
  codeBg: string; danger: string;
};

const PAL: Record<"light" | "dark", Pal> = {
  light: {
    pageBg: "#f3f4f6", cardBg: "#ffffff", cardBorder: "#e5e7eb",
    text: "#1f2937", strong: "#111827", muted: "#6b7280", faint: "#9ca3af",
    infoBg: "#fffbeb", infoBorder: "#fde68a", infoText: "#92400e",
    codeBg: "#f9fafb", danger: "#b91c1c",
  },
  dark: {
    pageBg: "#06060a", cardBg: "#101018", cardBorder: "#26262f",
    text: "#c9c9d4", strong: "#f4f4f7", muted: "#8b8b99", faint: "#5d5d6b",
    infoBg: "#1b1608", infoBorder: "#3d3013", infoText: "#d9b45c",
    codeBg: "#0a0a10", danger: "#f87171",
  },
};

type Strings = {
  hi: (name: string) => string;
  codeIntro: string; codeNote: (ttl: string) => string;
  context: string; notYou: string; secureBtn: string;
  verifyTitle: string; verifyIntro: string; verifyBtn: string; verifyLead: string;
  resetIntro: string; resetBtn: string; resetTip: string;
  receiptTitle: string; invoiceTitle: string; receiptNote: string;
  alertTitle: string; alertTip: string;
  welcomeTitle: (name: string) => string; welcomeSub: string;
  help: (email: string) => string;
  ignore: string; auto: string; footer: (domain: string) => string;
  amount: string; ref: string; to: string; plan: string;
  features: [string, string, string];
};

const S: Record<TxLocale, Strings> = {
  fr: {
    hi: (n) => `Bonjour${n ? ` ${n}` : ""},`,
    codeIntro: "Voici votre code de vérification :",
    codeNote: (ttl) => `Ce code est valable ${ttl}. Ne le partagez avec personne — les équipes TALA ne vous le demanderont jamais, ni par email ni par téléphone.`,
    context: "Demande effectuée",
    notYou: "Vous n'êtes pas à l'origine de cette demande ? Sécurisez votre compte immédiatement.",
    secureBtn: "Sécuriser mon compte",
    verifyTitle: "Confirmez votre adresse email",
    verifyIntro: "Il ne reste qu'une étape pour activer votre compte TALA. Confirmez votre adresse email en cliquant sur le bouton ci-dessous :",
    verifyBtn: "Confirmer mon adresse",
    verifyLead: "Une fois confirmée, votre adresse sert à sécuriser votre compte, retrouver votre mot de passe et recevoir les notifications importantes.",
    resetIntro: "Une demande de réinitialisation de mot de passe a été faite pour votre compte. Cliquez sur le bouton ci-dessous pour en choisir un nouveau :",
    resetBtn: "Réinitialiser mon mot de passe",
    resetTip: "Conseil : choisissez un mot de passe unique d'au moins 12 caractères, différent de ceux de vos autres services.",
    receiptTitle: "Reçu de transaction",
    invoiceTitle: "Votre facture",
    receiptNote: "Conservez cet email : il fait office de justificatif. Vous pouvez retrouver l'historique complet de vos transactions dans votre espace compte.",
    alertTitle: "Alerte de sécurité",
    alertTip: "Si cette activité ne vient pas de vous, changez votre mot de passe sans attendre et vérifiez les appareils connectés à votre compte.",
    welcomeTitle: (n) => `Bienvenue${n ? ` ${n}` : ""} !`,
    welcomeSub: "Votre compte est prêt. Voici ce que TALA vous réserve :",
    help: (email) => `Une question ? Notre équipe vous répond à ${email}.`,
    ignore: "Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet email — votre compte reste protégé.",
    auto: "Cet email a été envoyé automatiquement — merci de ne pas y répondre directement.",
    footer: (d) => `© ${new Date().getFullYear()} ${d} — Tous droits réservés.`,
    amount: "Montant", ref: "Référence", to: "Destinataire", plan: "Formule",
    features: [
      "Vidéos, films et séries des créateurs congolais — sur tous vos écrans.",
      "Shorts, lives et groupes de fans pour vivre la communauté.",
      "Studio intégré : importez, montez et publiez vos propres vidéos.",
    ],
  },
  en: {
    hi: (n) => `Hello${n ? ` ${n}` : ""},`,
    codeIntro: "Here is your verification code:",
    codeNote: (ttl) => `This code is valid for ${ttl}. Never share it — the TALA team will never ask for it, by email or by phone.`,
    context: "Request made",
    notYou: "Wasn't you? Secure your account immediately.",
    secureBtn: "Secure my account",
    verifyTitle: "Confirm your email address",
    verifyIntro: "One last step to activate your TALA account. Confirm your email address by clicking the button below:",
    verifyBtn: "Confirm my address",
    verifyLead: "Once confirmed, this address secures your account, helps you recover your password and delivers important notifications.",
    resetIntro: "A password reset was requested for your account. Click the button below to choose a new one:",
    resetBtn: "Reset my password",
    resetTip: "Tip: pick a unique password of at least 12 characters, different from your other services.",
    receiptTitle: "Transaction receipt",
    invoiceTitle: "Your invoice",
    receiptNote: "Keep this email as proof of payment. Your full transaction history is available in your account area.",
    alertTitle: "Security alert",
    alertTip: "If this activity wasn't you, change your password right away and review the devices connected to your account.",
    welcomeTitle: (n) => `Welcome${n ? ` ${n}` : ""}!`,
    welcomeSub: "Your account is ready. Here's what TALA has for you:",
    help: (email) => `Questions? Our team answers at ${email}.`,
    ignore: "If you did not make this request, simply ignore this email — your account stays protected.",
    auto: "This email was sent automatically — please do not reply directly.",
    footer: (d) => `© ${new Date().getFullYear()} ${d} — All rights reserved.`,
    amount: "Amount", ref: "Reference", to: "Recipient", plan: "Plan",
    features: [
      "Videos, films and series from Congolese creators — on every screen.",
      "Shorts, lives and fan groups to live the community.",
      "Built-in Studio: import, edit and publish your own videos.",
    ],
  },
  ln: {
    hi: (n) => `Mbote${n ? ` ${n}` : ""},`,
    codeIntro: "Code ya vérification na yo :",
    codeNote: (ttl) => `Code oyo ezali valable ${ttl}. Kabola yango na moto te — équipe ya TALA esɛngaka yango ata moke te.`,
    context: "Demande esalemaki",
    notYou: "Ezalaki yo te ? Batela compte na yo sika sika.",
    secureBtn: "Batela compte na nga",
    verifyTitle: "Nakonfirme adresse na yo",
    verifyIntro: "Etape moko nanu mpo na ko activer compte na yo ya TALA. Confirma adresse email na yo na bouton oyo :",
    verifyBtn: "Nakonfirme adresse na nga",
    verifyLead: "Adresse oyo ebátela compte na yo mpe ekosalisa yo kozwa lisusu mot de passe na yo.",
    resetIntro: "Demande ya réinitialisation ya mot de passe esalemaki mpo na compte na yo. Finá bouton oyo mpo na koponá ya sika :",
    resetBtn: "Nabongola mot de passe na nga",
    resetTip: "Likambo : pona mot de passe ya sika, molai (caractères 12+), ndenge ekeseni na ba services mosusu.",
    receiptTitle: "Reçu ya transaction",
    invoiceTitle: "Facture na yo",
    receiptNote: "Bomba email oyo : ezali preuve. Historique mobimba ya ba transactions na yo ezali na compte na yo.",
    alertTitle: "Alerte ya sécurité",
    alertTip: "Soki ezalaki yo te, bongola mot de passe na yo sika sika mpe talá ba appareils oyo ekangami na compte na yo.",
    welcomeTitle: (n) => `Boyeyi malamu${n ? ` ${n}` : ""} !`,
    welcomeSub: "Compte na yo ekoki. Tala oyo TALA ezali kopesa yo :",
    help: (email) => `Mituna ? Équipe na biso eyanola na ${email}.`,
    ignore: "Soki ezalaki yo te, tika email oyo kaka — compte na yo ekobatama.",
    auto: "Email oyo etindaki automatiquement — yànula yango te.",
    footer: (d) => `© ${new Date().getFullYear()} ${d}`,
    amount: "Montant", ref: "Référence", to: "Mpo na", plan: "Formule",
    features: [
      "Ba vidéos, films mpe séries ya ba créateurs congolais — na ba écrans nionso.",
      "Shorts, lives mpe ba groupes ya fans.",
      "Studio : importa, monta, pula ba vidéos na yo.",
    ],
  },
  sw: {
    hi: (n) => `Habari${n ? ` ${n}` : ""},`,
    codeIntro: "Hiki hapa nambari yako ya uthibitishaji:",
    codeNote: (ttl) => `Nambari hii ni halali kwa ${ttl}. Usishiriki na mtu yeyote — timu ya TALA haitaiomba kamwe.`,
    context: "Ombi lifanywa",
    notYou: "Si wewe? Linda akaunti yako mara moja.",
    secureBtn: "Linda akaunti yangu",
    verifyTitle: "Thibitisha anwani yako ya barua pepe",
    verifyIntro: "Hatua moja imebali ili kuwash akaunti yako ya TALA. Thibitisha anwani yako kwa kubofya kitufe hapa chini:",
    verifyBtn: "Thibitisha anwani yangu",
    verifyLead: "Anwani hii inalinda akaunti yako na kukusaidia kupata tena nenosiri lako.",
    resetIntro: "Ombi la kuweka upya nenosiri lifanywa kwa akaunti yako. Bofya kitufe hapa chini kuchagua jipya:",
    resetBtn: "Weka upya nenosiri langu",
    resetTip: "Ushauri: chagua nenosiri la kipekee la angalau herufi 12, tofauti na huduma zako zingine.",
    receiptTitle: "Risiti ya muamala",
    invoiceTitle: "Ankara yako",
    receiptNote: "Weka barua pepe hii: ni uthibitisho. Historia kamili ya miamala yako ipo katika akaunti yako.",
    alertTitle: "Tahadhari ya usalama",
    alertTip: "Ikiwa shughuli hii si yako, badilisha nenosiri lako mara moja na ukague vifaa vilivyounganishwa na akaunti yako.",
    welcomeTitle: (n) => `Karibu${n ? ` ${n}` : ""}!`,
    welcomeSub: "Akaunti yako iko tayari. Hiki ndicho TALA inakupa:",
    help: (email) => `Maswali? Timu yetu hujibu kwa ${email}.`,
    ignore: "Ikiwa hukuomba hili, puuza tu barua pepe hii — akaunti yako inabaki salama.",
    auto: "Barua pepe hii ilitumwa kiotomatiki — usijibu moja kwa moja.",
    footer: (d) => `© ${new Date().getFullYear()} ${d}`,
    amount: "Kiasi", ref: "Rejea", to: "Kwa", plan: "Mpango",
    features: [
      "Video, filamu na mfululizo kutoka kwa watayarishi wa Kongo — skrini zote.",
      "Shorts, lives na vikundi vya mashabiki.",
      "Studio: ingiza, hariri na uchapishie video zako.",
    ],
  },
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const cell = (content: string, style = "") => `<td style="${style}">${content}</td>`;
const row = (content: string) => `<tr>${content}</tr>`;
// href : échappé + limité à http(s)/mailto — jamais de javascript: ni
// d'injection d'attribut depuis `data`.
const safeHref = (href: string) =>
  /^(https?:|mailto:)/i.test(href) ? esc(href) : "#";

const btn = (href: string, label: string, brand: Brand) =>
  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:26px 0"><tr><td align="center"><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="${brand.color}" style="border-radius:10px"><a href="${safeHref(href)}" target="_blank" rel="noopener" style="display:inline-block;padding:15px 42px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:700;color:${brand.ctaText || "#ffffff"};text-decoration:none;border-radius:10px;letter-spacing:.01em">${esc(label)}</a></td></tr></table></td></tr></table>`;

const F = "font-family:Arial,Helvetica,sans-serif;";

const p = (pal: Pal, html: string, style = "") =>
  `<p style="${F}font-size:15px;line-height:1.7;color:${pal.text};margin:0 0 16px;${style}">${html}</p>`;

const h2 = (pal: Pal, text: string) =>
  `<h1 style="${F}font-size:24px;line-height:1.3;font-weight:800;color:${pal.strong};margin:0 0 18px;letter-spacing:-.01em">${text}</h1>`;

// Visuel de couverture/annonce (affiche portrait, centrée, taille bornée).
const img = (src: string) =>
  `<img src="${safeHref(src)}" alt="" width="180" style="display:block;width:100%;max-width:180px;height:auto;border-radius:10px;margin:0 auto 18px">`;

// Pixel d'ouverture 1×1 (marketing uniquement, `data.pixel`).
const pxl = (data: Record<string, string>) =>
  data.pixel ? `<img src="${safeHref(data.pixel)}" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px;opacity:0">` : "";

const codeBlock = (code: string, brand: Brand, pal: Pal) =>
  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:10px 0 22px"><tr><td align="center"><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td bgcolor="${pal.codeBg}" style="border:1.5px dashed ${brand.color};border-radius:14px;padding:20px 44px"><span style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:700;letter-spacing:8px;color:${brand.color}">${esc(code)}</span></td></tr></table></td></tr></table>`;

const contextLine = (s: Strings, pal: Pal, data: Record<string, string>) => {
  const bits = [data.ip && `IP ${esc(data.ip)}`, data.device && esc(data.device), data.place && esc(data.place)].filter(Boolean);
  if (!bits.length) return "";
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${pal.infoBg}" style="border:1px solid ${pal.infoBorder};border-radius:10px;margin:22px 0"><tr><td style="padding:13px 18px;${F}font-size:12.5px;color:${pal.infoText};line-height:1.6">${esc(s.context)} — ${bits.join(" · ")}</td></tr></table>`;
};

const tipBox = (pal: Pal, html: string) =>
  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0;border-top:1px solid ${pal.cardBorder}"><tr><td style="padding:18px 2px 4px;${F}font-size:13px;line-height:1.7;color:${pal.muted}">${html}</td></tr></table>`;

const notYou = (s: Strings, app: TxApp, pal: Pal, data: Record<string, string>) => {
  const url = data.secureUrl || `https://${BRAND[app].domain}/settings`;
  return `${p(pal, `<span style="color:${pal.danger};font-weight:600">${esc(s.notYou)}</span>`)}${btn(url, s.secureBtn, { ...BRAND[app], color: "#1f2937", ctaText: "#ffffff" })}`;
};

const featureList = (pal: Pal, brand: Brand, items: string[]) =>
  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:6px 0 20px">${items
    .map(
      (it) =>
        row(
          cell(
            `<span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:50%;background:${brand.color};color:${brand.ctaText || "#fff"};font-size:12px;font-weight:800">✓</span>`,
            "width:34px;vertical-align:top;padding:4px 0"
          ) +
            cell(`<span style="${F}font-size:14px;line-height:1.65;color:${pal.text}">${esc(it)}</span>`, "vertical-align:top;padding:5px 0")
        )
    )
    .join("")}</table>`;

function layout(app: TxApp, locale: TxLocale, inner: string, data: Record<string, string>): string {
  const b = BRAND[app];
  const s = S[locale];
  const pal = PAL[b.theme];
  const logo = b.icon || data.logoUrl || "";
  const base = `https://${b.domain}`;
  const support = data.supportEmail || `support@${b.domain}`;

  const headerMark = logo
    ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td style="padding-right:12px"><img src="${safeHref(logo)}" width="40" height="40" alt="${esc(b.name)}" style="display:block;border-radius:10px;border:0"></td><td style="vertical-align:middle"><span style="${F}font-size:23px;font-weight:800;color:${b.color};letter-spacing:.22em">${esc(b.name.toUpperCase())}</span></td></tr></table>`
    : `<span style="${F}font-size:26px;font-weight:800;color:${b.color};letter-spacing:.22em">${esc(b.name.toUpperCase())}</span>`;

  const footLinks = [
    [b.name, base],
    [locale === "en" ? "Help" : "Aide", `${base}/help`],
    [locale === "en" ? "Privacy" : "Confidentialité", `${base}/privacy`],
    [locale === "en" ? "Terms" : "Conditions", `${base}/terms`],
  ]
    .map(([label, url]) => `<a href="${safeHref(url)}" target="_blank" rel="noopener" style="color:${pal.muted};text-decoration:none;font-size:12px">${esc(label)}</a>`)
    .join(`<span style="color:${pal.faint}">&nbsp;·&nbsp;</span>`);

  return `<!DOCTYPE html>
<html lang="${locale}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="${b.theme === "dark" ? "dark" : "light"}">
<meta name="supported-color-schemes" content="${b.theme === "dark" ? "dark" : "light"}">
<title>${esc(b.name)}</title>
</head>
<body style="margin:0;padding:0;background-color:${pal.pageBg}">
<div style="display:none;max-height:0;overflow:hidden">${esc(b.name)} — ${esc(b.tagline[locale])}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${pal.pageBg}">
<tr><td align="center" style="padding:36px 16px">
<table role="presentation" width="560" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;width:100%">

${row(cell(headerMark, "padding:0 10px 24px"))}

${row(cell(`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${pal.cardBg}" style="border-radius:18px;border:1px solid ${pal.cardBorder}"><tr><td style="padding:0"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td height="4" style="height:4px;line-height:4px;font-size:0;border-radius:18px 18px 0 0" bgcolor="${b.color}">&nbsp;</td></tr></table><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="padding:40px 36px 34px">${inner}</td></tr></table></td></tr></table>`))}

${row(cell(`<p style="${F}font-size:12px;color:${pal.muted};margin:24px 10px 0;line-height:1.8;text-align:center">${footLinks}<br><span style="color:${pal.faint}">${esc(s.help(support))}</span><br><span style="color:${pal.faint}">${esc(s.auto)}<br>${esc(s.footer(b.domain))}</span></p>`))}

</table>
</td></tr>
</table>
</body>
</html>`;
}

/**
 * Rend un message transactionnel complet.
 * `data` : champs propres au type (code, url, name, amount, ref, ip, device, place…).
 */
export function renderTx(app: TxApp, type: TxType, locale: TxLocale, data: Record<string, string>): TxMessage {
  const b = BRAND[app] ?? BRAND.ayeba;
  const s = S[locale] ?? S.fr;
  const pal = PAL[b.theme];
  const name = data.name || "";
  const hi = p(pal, esc(s.hi(name)), `font-size:16px;font-weight:600;color:${pal.strong}`);

  switch (type) {
    case "otp": {
      const subject = `${b.name} — ${locale === "en" ? "your code" : "votre code"} ${data.code || ""}`.trim();
      const inner = `${h2(pal, esc(locale === "en" ? "Your verification code" : "Votre code de vérification"))}${hi}${p(pal, esc(s.codeIntro))}${codeBlock(data.code || "······", b, pal)}${p(pal, esc(s.codeNote(data.ttl || "10 minutes")))}${contextLine(s, pal, data)}${tipBox(pal, esc(s.ignore))}`;
      const text = `${s.hi(name)}\n\n${s.codeIntro} ${data.code}\n\n${s.codeNote(data.ttl || "10 minutes")}\n\n${s.ignore}\n\n— ${b.name}`;
      return { subject, text, html: layout(app, locale, inner, data) };
    }
    case "verify": {
      const subject = locale === "en" ? `${b.name} — confirm your address` : `${b.name} — confirmez votre adresse`;
      const inner = `${h2(pal, esc(s.verifyTitle))}${hi}${p(pal, esc(s.verifyIntro))}${btn(data.url || "#", s.verifyBtn, b)}${featureList(pal, b, s.features)}${contextLine(s, pal, data)}${tipBox(pal, esc(s.verifyLead))}${p(pal, `<span style="font-size:13px">${esc(s.ignore)}</span>`)}`;
      const text = `${s.hi(name)}\n\n${s.verifyIntro}\n${data.url}\n\n${s.ignore}\n\n— ${b.name}`;
      return { subject, text, html: layout(app, locale, inner, data) };
    }
    case "reset": {
      const subject = locale === "en" ? `${b.name} — reset your password` : `${b.name} — réinitialisation du mot de passe`;
      const inner = `${h2(pal, esc(locale === "en" ? "Reset your password" : "Réinitialisation du mot de passe"))}${hi}${p(pal, esc(s.resetIntro))}${btn(data.url || "#", s.resetBtn, b)}${contextLine(s, pal, data)}${tipBox(pal, esc(s.resetTip))}${notYou(s, app, pal, data)}`;
      const text = `${s.hi(name)}\n\n${s.resetIntro}\n${data.url}\n\n${s.notYou}\n\n— ${b.name}`;
      return { subject, text, html: layout(app, locale, inner, data) };
    }
    case "receipt":
    case "invoice": {
      const title = type === "receipt" ? s.receiptTitle : s.invoiceTitle;
      const subject = `${b.name} — ${title}${data.ref ? ` · ${data.ref}` : ""}`;
      const rows = [
        [s.amount, data.amount],
        [s.plan, data.plan],
        [s.ref, data.ref],
        [s.to, data.counterparty],
      ].filter(([, v]) => v)
        .map(([k, v]) => row(cell(`<span style="${F}font-size:13px;color:${pal.muted}">${esc(k!)}</span>`, `padding:12px 0;border-bottom:1px solid ${pal.cardBorder}`) + cell(`<span style="${F}font-size:14px;font-weight:600;color:${pal.strong};text-align:right">${esc(v!)}</span>`, `padding:12px 0;border-bottom:1px solid ${pal.cardBorder};text-align:right`)))
        .join("");
      const inner = `${h2(pal, esc(title))}${hi}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 20px;border-top:1px solid ${pal.cardBorder}">${rows}</table>${data.url ? btn(data.url, locale === "en" ? "View details" : "Voir le détail", b) : ""}${tipBox(pal, esc(s.receiptNote))}`;
      const text = `${s.hi(name)}\n\n${title}\n${data.amount ? `${s.amount}: ${data.amount}\n` : ""}${data.ref ? `${s.ref}: ${data.ref}\n` : ""}\n— ${b.name}`;
      return { subject, text, html: layout(app, locale, inner, data) };
    }
    case "alert": {
      const subject = `${b.name} — ${s.alertTitle}`;
      const inner = `${h2(pal, `<span style="color:${pal.danger}">${esc(data.title || s.alertTitle)}</span>`)}${hi}${p(pal, esc(data.detail || ""))}${contextLine(s, pal, data)}${tipBox(pal, esc(s.alertTip))}${notYou(s, app, pal, data)}`;
      const text = `${s.hi(name)}\n\n${s.alertTitle}\n${data.detail || ""}\n\n${s.notYou}\n\n— ${b.name}`;
      return { subject, text, html: layout(app, locale, inner, data) };
    }
    case "welcome": {
      const subject = s.welcomeTitle(name).replace(" !", ` — ${b.name}!`);
      const inner = `${data.image ? img(data.image) : ""}${h2(pal, `<span style="color:${b.color}">${esc(s.welcomeTitle(name))}</span>`)}${hi}${p(pal, esc(data.intro || b.tagline[locale]))}${p(pal, `<b style="color:${pal.strong}">${esc(s.welcomeSub)}</b>`)}${featureList(pal, b, s.features)}${data.url ? btn(data.url, locale === "en" ? "Get started" : "Commencer", b) : ""}${pxl(data)}`;
      const text = `${s.welcomeTitle(name)}\n\n${data.intro || b.tagline[locale]}\n\n— ${b.name}`;
      return { subject, text, html: layout(app, locale, inner, data) };
    }
    case "notification":
    default: {
      const subject = data.subject || `${b.name} — notification`;
      const unsub = data.unsub
        ? `<p style="${F}font-size:11px;color:${pal.faint};text-align:center;margin:28px 0 0"><a href="${safeHref(data.unsub)}" style="color:${pal.faint};text-decoration:underline">${esc(locale === "en" ? "Unsubscribe from these emails" : "Se désinscrire de ces e-mails")}</a></p>`
        : "";
      const inner = `${data.image ? img(data.image) : ""}${h2(pal, esc(data.title || subject))}${hi}${p(pal, esc(data.detail || data.subject || ""))}${data.url ? btn(data.url, data.cta || (locale === "en" ? "View" : "Voir"), b) : ""}${unsub}${pxl(data)}`;
      const text = `${s.hi(name)}\n\n${data.detail || data.subject || ""}\n\n— ${b.name}`;
      return { subject, text, html: layout(app, locale, inner, data) };
    }
  }
}
