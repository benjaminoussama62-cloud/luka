import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { DbUser } from "./db";
import { findUserByEmail, findUserById, getUsers, saveUsers } from "./db";
import { syncUserToSqlite } from "./users-sqlite";

export const SESSION_COOKIE = "ayeba_session";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  provider: "email" | "google" | "github" | "microsoft" | "apple" | "mail";
};

function secretKey() {
  const secret =
    process.env.AUTH_SECRET ||
    (process.env.NODE_ENV === "development" ? "ayeba-dev-secret-min-32-chars!!" : undefined);
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET manquant. Copie .env.example vers .env.local");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(user: SessionUser) {
  return new SignJWT({ sub: user.id, email: user.email, name: user.name })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}

export async function readSessionToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub) return null;
    const user = await findUserById(payload.sub as string);
    // Suspended accounts lose their session immediately.
    if (!user || user.status === "suspended") return null;
    return toSessionUser(user);
  } catch {
    return null;
  }
}

export function toSessionUser(u: DbUser): SessionUser {
  return {
    id: u.id,
    // Some legacy/OAuth rows carry a null name — never emit it to clients.
    name: u.name?.trim() || u.email.split("@")[0],
    email: u.email,
    avatarColor: u.avatarColor,
    provider: u.provider,
  };
}

/** Session id from the signed cookie alone — no database round trip. */
export async function getSessionUserId(): Promise<string | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function getSessionFromCookies(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return readSessionToken(token);
}

/**
 * Les produits Ayeba (Mbongo, Mail, Studio, Developers, Ayebi) exigent un
 * compte Ayeba — créé par email/mot de passe ou via la session Mail. Une
 * session ouverte via un provider externe (Google/GitHub/Microsoft, ex.
 * dans le navigateur desktop) ne débloque aucun de ces produits.
 */
export function isAyebaAccount(user: SessionUser): boolean {
  return user.provider === "email" || user.provider === "mail";
}

/** Domaine de cookie partagé — "ayeba.app" rend la session valide sur
 *  tous les sous-domaines produits (mail.ayeba.app, mbongo.ayeba.app…).
 *  Vide en dev : cookie host-only (localhost). */
function cookieDomain(): string | undefined {
  return process.env.AYEBA_COOKIE_DOMAIN?.trim() || undefined;
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  const secure =
    process.env.VERCEL === "1" ||
    process.env.NODE_ENV === "production" ||
    process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") === true;
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    domain: cookieDomain(),
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  const domain = cookieDomain();
  // Un cookie posé avec Domain= ne s'efface qu'avec le même Domain.
  if (domain) jar.set(SESSION_COOKIE, "", { path: "/", domain, maxAge: 0 });
  else jar.delete(SESSION_COOKIE);
}

const COLORS = ["#e85d04", "#ff6b35", "#64748b", "#94a3b8", "#f97316", "#78716c"];

export async function registerUser(email: string, password: string, name?: string) {
  const existing = await findUserByEmail(email);
  if (existing) return { error: "Compte déjà existant." as const };

  const normalizedEmail = email.trim().toLowerCase();
  const user: DbUser = {
    id: crypto.randomUUID(),
    name: name?.trim() || normalizedEmail.split("@")[0],
    email: normalizedEmail,
    passwordHash: await hashPassword(password),
    avatarColor: COLORS[Math.floor(Math.random() * COLORS.length)],
    provider: "email",
    createdAt: new Date().toISOString(),
    status: "active",
  };
  const users = await getUsers();
  await saveUsers([...users, user]);
  syncUserToSqlite(user);
  await provisionMailForUser(user);
  return { user: toSessionUser(user) };
}

export async function loginUser(email: string, password: string) {
  const user = await findUserByEmail(email);
  if (!user) return { error: "Identifiants invalides." as const };
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return { error: "Identifiants invalides." as const };
  if (user.status === "suspended") {
    return { error: "Compte suspendu. Contacte le support." as const };
  }
  syncUserToSqlite(user);
  await provisionMailForUser(user);
  return { user: toSessionUser(user) };
}

/** Crée la boîte @ayeba.app du compte si absente — comme Gmail avec Google. */
async function provisionMailForUser(user: DbUser) {
  try {
    const { ensureMailAccount } = await import("@/lib/mail/mail");
    ensureMailAccount(user.id, user.email.toLowerCase(), user.name);
  } catch {
    // Non-bloquant — l'échec ne doit pas empêcher la connexion
  }
}

export async function upsertOAuthUser(profile: {
  provider: DbUser["provider"];
  email: string;
  name: string;
  sub: string;
}) {
  const users = await getUsers();
  const email = profile.email.toLowerCase();
  let user = users.find((u) => u.email === email);
  const brandColors: Partial<Record<DbUser["provider"], string>> = {
    google: "#4285F4",
    github: "#24292f",
    microsoft: "#00A4EF",
    apple: "#555555",
  };
  if (!user) {
    user = {
      id: profile.sub || crypto.randomUUID(),
      // Provider may omit display name — never store NULL (users.name is NOT NULL).
      name: profile.name?.trim() || email.split("@")[0],
      email,
      passwordHash: "",
      avatarColor: brandColors[profile.provider] ?? "#e85d04",
      provider: profile.provider,
      createdAt: new Date().toISOString(),
      status: "active",
    };
    await saveUsers([...users, user]);
  } else {
    // Heal legacy rows that were written with an empty/null name.
    if (!user.name?.trim()) {
      user.name = email.split("@")[0];
      await saveUsers(users.map((u) => (u.id === user!.id ? user! : u)));
    }
    syncUserToSqlite(user);
  }
  await provisionMailForUser(user);
  return toSessionUser(user);
}

/** @deprecated use upsertOAuthUser */
export async function upsertGoogleUser(profile: {
  email: string;
  name: string;
  sub: string;
}) {
  return upsertOAuthUser({ ...profile, provider: "google" });
}
