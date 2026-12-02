"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { RANK, deny, endSession, getUser, hashPassword, startSession, verifyPassword } from "./auth";
import { db } from "./db";
import type { Role } from "./types";

type Result = { ok: true; notice?: string; value?: string } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });
const refresh = () => revalidatePath("/", "layout");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES: Role[] = ["OWNER", "ADMIN", "MEMBER", "VIEWER"];

// Frein aux essais de mots de passe : 8 tentatives par adresse sur 10 minutes.
const attempts = new Map<string, { count: number; until: number }>();
function tooMany(email: string) {
  const now = Date.now();
  const entry = attempts.get(email);
  if (!entry || entry.until < now) {
    attempts.set(email, { count: 1, until: now + 600_000 });
    return false;
  }
  entry.count++;
  return entry.count > 8;
}

/** Inscription : le tout premier compte devient propriétaire ; les suivants passent par une invitation. */
export async function register(input: { name: string; email: string; password: string; invite?: string }): Promise<Result> {
  const name = (input.name ?? "").trim().slice(0, 60);
  const email = (input.email ?? "").trim().toLowerCase();
  const password = input.password ?? "";
  if (!name) return fail("Indique ton nom.");
  if (!EMAIL.test(email)) return fail("Adresse e-mail invalide.");
  if (password.length < 8) return fail("Le mot de passe doit faire au moins 8 caractères.");

  const first = (await db.user.count()) === 0;
  const invite = first
    ? null
    : await db.invite.findFirst({ where: { token: input.invite || "-", expiresAt: { gt: new Date() } } });
  if (!first && !invite) return fail("Castix est sur invitation : demande un lien à un administrateur.");
  if (await db.user.findUnique({ where: { email } })) return fail("Un compte existe déjà avec cette adresse.");

  const user = await db.user.create({
    data: { name, email, passwordHash: hashPassword(password), role: first ? "OWNER" : invite!.role },
  });
  if (invite) await db.invite.delete({ where: { id: invite.id } });
  await startSession(user.id);
  redirect("/calendar");
}

export async function login(input: { email: string; password: string }): Promise<Result> {
  const email = (input.email ?? "").trim().toLowerCase();
  if (tooMany(email)) return fail("Trop de tentatives. Réessaie dans quelques minutes.");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !verifyPassword(input.password ?? "", user.passwordHash)) {
    return fail("Adresse ou mot de passe incorrect.");
  }
  attempts.delete(email);
  await startSession(user.id);
  redirect("/calendar");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

export async function updateAccount(input: { name: string; currentPassword?: string; newPassword?: string }): Promise<Result> {
  const me = await getUser();
  if (!me) return fail("Ta session a expiré. Reconnecte-toi.");
  const name = (input.name ?? "").trim().slice(0, 60);
  if (!name) return fail("Indique ton nom.");
  const data: { name: string; passwordHash?: string } = { name };

  if (input.newPassword) {
    if (input.newPassword.length < 8) return fail("Le nouveau mot de passe doit faire au moins 8 caractères.");
    const row = await db.user.findUnique({ where: { id: me.id } });
    if (!row || (row.passwordHash !== "" && !verifyPassword(input.currentPassword ?? "", row.passwordHash))) {
      return fail("Le mot de passe actuel est incorrect.");
    }
    data.passwordHash = hashPassword(input.newPassword);
  }
  await db.user.update({ where: { id: me.id }, data });
  refresh();
  return { ok: true, notice: "Compte mis à jour." };
}

// ───────── Équipe ─────────

/** Crée un lien d'invitation valable 7 jours pour le rôle donné. */
export async function createInvite(role: Role): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  const me = (await getUser())!;
  if (!ROLES.includes(role) || RANK[role] > RANK[me.role]) return fail("Tu ne peux pas inviter avec ce rôle.");
  const token = randomBytes(24).toString("base64url");
  await db.invite.create({ data: { token, role, expiresAt: new Date(Date.now() + 7 * 86_400_000) } });
  refresh();
  return { ok: true, value: token };
}

export async function deleteInvite(id: string): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  await db.invite.deleteMany({ where: { id } });
  refresh();
  return { ok: true, notice: "Invitation annulée." };
}

/** Le dernier propriétaire ne peut ni être rétrogradé ni retiré. */
async function lastOwner(userId: string) {
  const owners = await db.user.findMany({ where: { role: "OWNER" }, select: { id: true } });
  return owners.length === 1 && owners[0].id === userId;
}

export async function setUserRole(userId: string, role: Role): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  const me = (await getUser())!;
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target || !ROLES.includes(role)) return fail("Membre introuvable.");
  // On ne touche qu'aux rôles inférieurs ou égaux au sien, et on n'en donne pas de plus élevé.
  if (RANK[target.role as Role] > RANK[me.role] || RANK[role] > RANK[me.role]) {
    return fail("Ton rôle ne permet pas ce changement.");
  }
  if (role !== "OWNER" && (await lastOwner(userId))) return fail("Il faut garder au moins un propriétaire.");
  await db.user.update({ where: { id: userId }, data: { role } });
  refresh();
  return { ok: true, notice: "Rôle mis à jour." };
}

export async function removeUser(userId: string): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  const me = (await getUser())!;
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return fail("Membre introuvable.");
  if (target.id === me.id) return fail("Tu ne peux pas te retirer toi-même.");
  if (RANK[target.role as Role] > RANK[me.role]) return fail("Ton rôle ne permet pas de retirer ce membre.");
  if (await lastOwner(userId)) return fail("Il faut garder au moins un propriétaire.");
  await db.user.delete({ where: { id: userId } });
  refresh();
  return { ok: true, notice: "Membre retiré." };
}
