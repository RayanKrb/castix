import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import type { InviteDTO, Role, UserDTO } from "./types";

export const SESSION_COOKIE = "castix_session";
const SESSION_DAYS = 30;

/** Du moins au plus de droits. */
export const RANK: Record<Role, number> = { VIEWER: 0, MEMBER: 1, ADMIN: 2, OWNER: 3 };

// ───────── Mots de passe ─────────

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const given = scryptSync(password, Buffer.from(salt, "hex"), expected.length);
  return timingSafeEqual(given, expected);
}

// ───────── Sessions ─────────

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

/** Ouvre une session : le navigateur garde le jeton, la base n'en garde que l'empreinte. */
export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.session.create({ data: { id: digest(token), userId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: digest(token) } });
  jar.delete(SESSION_COOKIE);
}

/** Utilisateur de la requête en cours, ou null. Mis en cache le temps d'un rendu. */
export const getUser = cache(async (): Promise<UserDTO | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { id: digest(token) }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  const { id, name, email, role } = session.user;
  return { id, name, email, role: role as Role };
});

/** Pour les pages : renvoie l'utilisateur, ou redirige vers la connexion. */
export async function requireUser(): Promise<UserDTO> {
  const user = await getUser();
  if (!user) redirect((await db.user.count()) === 0 ? "/register" : "/login");
  return user;
}

// ───────── Droits ─────────

// Les appels venant de l'API publique sont déjà authentifiés par la clé d'API.
const apiContext = new AsyncLocalStorage<true>();
export const runAsApi = <T>(fn: () => Promise<T>) => apiContext.run(true, fn);

/** Pour les actions serveur : renvoie une erreur si l'utilisateur n'a pas au moins ce rôle, sinon null. */
export async function deny(min: Role): Promise<{ ok: false; error: string } | null> {
  if (apiContext.getStore()) return null;
  const user = await getUser();
  if (!user) return { ok: false, error: "Ta session a expiré. Reconnecte-toi." };
  if (RANK[user.role] < RANK[min]) return { ok: false, error: "Ton rôle ne permet pas cette action." };
  return null;
}

// ───────── Équipe ─────────

export async function listUsers(): Promise<UserDTO[]> {
  const rows = await db.user.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map(({ id, name, email, role }) => ({ id, name, email, role: role as Role }));
}

export async function listInvites(): Promise<InviteDTO[]> {
  const rows = await db.invite.findMany({ where: { expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  return rows.map(({ id, token, role }) => ({ id, token, role: role as Role }));
}
