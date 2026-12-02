"use server";

import { revalidatePath } from "next/cache";
import { seal } from "./crypto";
import { db } from "./db";
import { MAX_MEDIA, isSafeMediaId } from "./media";
import { getProvider } from "./providers";
import { countChars, providerMeta } from "./providers/meta";
import { ProviderError } from "./providers/types";
import { publishPost } from "./publish";
import type { MediaDTO } from "./types";

export type Result = { ok: true; notice?: string; warn?: boolean } | { ok: false; error: string };

const fail = (error: string): Result => ({ ok: false, error });
const refresh = () => revalidatePath("/", "layout");

// ───────── Canaux ─────────

export async function connectChannel(providerId: string, fields: Record<string, string>): Promise<Result> {
  try {
    const provider = getProvider(providerId);
    const account = await provider.connect(fields);
    const existing = await db.channel.findFirst({ where: { provider: providerId, handle: account.handle, name: account.name } });
    const data = {
      provider: providerId,
      name: account.name,
      handle: account.handle,
      avatar: account.avatar ?? null,
      credentials: seal(account.credentials),
    };
    if (existing) await db.channel.update({ where: { id: existing.id }, data });
    else await db.channel.create({ data });
    refresh();
    return { ok: true, notice: `${account.name} est connecté.` };
  } catch (e) {
    if (e instanceof ProviderError) return fail(e.message);
    console.error("[castix] connexion", e);
    return fail("La connexion a échoué. Réessaie dans un instant.");
  }
}

export async function deleteChannel(id: string): Promise<Result> {
  await db.channel.delete({ where: { id } }).catch(() => null);
  refresh();
  return { ok: true, notice: "Canal déconnecté." };
}

// ───────── Posts ─────────

export type SavePostInput = {
  id?: string;
  content: string;
  channelIds: string[];
  media: MediaDTO[];
  scheduledAt: string | null;
  mode: "draft" | "schedule" | "now";
};

const EDITABLE = ["DRAFT", "SCHEDULED", "FAILED"];

function summarize(result: Awaited<ReturnType<typeof publishPost>>): Result {
  if (!result) return fail("Post introuvable.");
  const failed = result.targets.filter((t) => t.status === "FAILED");
  if (result.status === "PUBLISHED") {
    return { ok: true, notice: result.targets.length > 1 ? `Publié sur ${result.targets.length} canaux.` : "Publié." };
  }
  const detail = failed.map((t) => `${t.channel.name} — ${t.error}`).join(" · ");
  return {
    ok: true,
    warn: true,
    notice: result.status === "PARTIAL" ? `Publié en partie. ${detail}` : `Échec de la publication. ${detail}`,
  };
}

export async function savePost(input: SavePostInput): Promise<Result> {
  const content = (input.content ?? "").trim();
  const media = (input.media ?? []).filter((m) => isSafeMediaId(m.id)).slice(0, MAX_MEDIA);
  const channelIds = [...new Set(input.channelIds ?? [])];
  const channels = await db.channel.findMany({ where: { id: { in: channelIds } } });

  if (input.mode !== "draft") {
    if (!content && media.length === 0) return fail("Écris quelque chose avant de publier.");
    if (channels.length === 0) return fail("Choisis au moins un canal.");
    for (const c of channels) {
      const meta = providerMeta(c.provider);
      const over = countChars(content) - meta.maxLength;
      if (over > 0) return fail(`Trop long pour ${meta.name} : ${over} caractère${over > 1 ? "s" : ""} en trop.`);
    }
  } else if (!content && media.length === 0) {
    return fail("Le brouillon est vide.");
  }

  let scheduledAt: Date | null = input.scheduledAt ? new Date(input.scheduledAt) : null;
  if (scheduledAt && Number.isNaN(scheduledAt.getTime())) scheduledAt = null;
  if (input.mode === "schedule") {
    if (!scheduledAt) return fail("Choisis une date et une heure.");
    if (scheduledAt.getTime() < Date.now() - 60_000) return fail("Cette date est déjà passée.");
  }
  if (input.mode === "now") scheduledAt = new Date();

  const status = input.mode === "draft" ? "DRAFT" : input.mode === "schedule" ? "SCHEDULED" : "PUBLISHING";
  const data = { content, media: JSON.stringify(media), status, scheduledAt };
  const targets = channels.map((c) => ({ channelId: c.id }));

  let id = input.id;
  if (id) {
    // La condition sur le statut empêche de modifier un post que le scheduler vient de prendre.
    const updated = await db.post.updateMany({ where: { id, status: { in: EDITABLE } }, data });
    if (updated.count === 0) return fail("Ce post ne peut plus être modifié.");
    await db.postTarget.deleteMany({ where: { postId: id } });
    await db.postTarget.createMany({ data: targets.map((t) => ({ ...t, postId: id! })) });
  } else {
    id = (await db.post.create({ data: { ...data, targets: { create: targets } } })).id;
  }

  let result: Result = {
    ok: true,
    notice: input.mode === "draft" ? "Brouillon enregistré." : "Post programmé.",
  };
  if (input.mode === "now") result = summarize(await publishPost(id));
  refresh();
  return result;
}

export async function retryPost(id: string): Promise<Result> {
  const claimed = await db.post.updateMany({
    where: { id, status: { in: ["FAILED", "PARTIAL"] } },
    data: { status: "PUBLISHING" },
  });
  if (claimed.count === 0) return fail("Ce post n'est pas en échec.");
  const result = summarize(await publishPost(id));
  refresh();
  return result;
}

export async function reschedulePost(id: string, iso: string): Promise<Result> {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fail("Date invalide.");
  if (date.getTime() < Date.now() - 60_000) return fail("Impossible de programmer dans le passé.");
  const updated = await db.post.updateMany({
    where: { id, status: { in: ["DRAFT", "SCHEDULED"] } },
    data: { scheduledAt: date },
  });
  if (updated.count === 0) return fail("Ce post ne peut plus être déplacé.");
  refresh();
  return { ok: true };
}

export async function deletePost(id: string): Promise<Result> {
  const deleted = await db.post.deleteMany({ where: { id, status: { not: "PUBLISHING" } } });
  if (deleted.count === 0) return fail("Publication en cours, réessaie dans un instant.");
  refresh();
  return { ok: true, notice: "Post supprimé." };
}
