"use server";

import { revalidatePath } from "next/cache";
import { saveClient } from "./apps";
import { upsertChannel } from "./channels";
import { db } from "./db";
import { randomBytes } from "node:crypto";
import { unlink } from "node:fs/promises";
import { API_KEY_SETTING, hashKey } from "./api-auth";
import { deny } from "./auth";
import { fetchFeed, isPublicUrl } from "./feeds";
import { MAX_MEDIA, isSafeMediaId, isVideo, mediaPath } from "./media";
import { listMedia } from "./queries";
import { getProvider } from "./providers";
import { countChars, providerMeta } from "./providers/meta";
import { ProviderError } from "./providers/types";
import { publishPost } from "./publish";
import { spawnNext } from "./repeat";
import { type MediaDTO, type PostSettings, REPEAT_OPTIONS, parseSettings } from "./types";

export type Result =
  | { ok: true; notice?: string; warn?: boolean; id?: string; value?: string }
  | { ok: false; error: string };

const fail = (error: string): Result => ({ ok: false, error });
const refresh = () => revalidatePath("/", "layout");

// ───────── Canaux ─────────

export async function connectChannel(providerId: string, fields: Record<string, string>): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  try {
    const provider = getProvider(providerId);
    if (!provider.connect) return fail("Ce réseau se connecte par autorisation, pas par identifiants.");
    const account = await provider.connect(fields);
    await upsertChannel(providerId, account);
    refresh();
    return { ok: true, notice: `${account.name} est connecté.` };
  } catch (e) {
    if (e instanceof ProviderError) return fail(e.message);
    console.error("[castix] connexion", e);
    return fail("La connexion a échoué. Réessaie dans un instant.");
  }
}

/** Enregistre les clés de l'application développeur d'un réseau OAuth. */
export async function saveProviderApp(providerId: string, clientId: string, clientSecret: string): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  const meta = providerMeta(providerId);
  if (!meta.oauth) return fail("Ce réseau n'utilise pas de clés d'application.");
  const id = (clientId ?? "").trim();
  const secret = (clientSecret ?? "").trim();
  if (!id || !secret) return fail("Renseigne les deux clés.");
  await saveClient(providerId, { clientId: id, clientSecret: secret });
  refresh();
  return { ok: true };
}

export async function deleteChannel(id: string): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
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
  settings?: PostSettings;
  /** Texte propre à certains canaux : { identifiant du canal : texte }. */
  overrides?: Record<string, string>;
  /** Parties suivantes du fil. */
  thread?: string[];
  /** Identifiants de tags. */
  tags?: string[];
  /** Post récurrent : intervalle en jours. */
  repeatDays?: number | null;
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
  const denied = await deny("MEMBER");
  if (denied) return denied;
  const content = (input.content ?? "").trim();
  const media = (input.media ?? []).filter((m) => isSafeMediaId(m.id)).slice(0, MAX_MEDIA);
  const settings = parseSettings(JSON.stringify(input.settings ?? {}));
  const thread = (input.thread ?? []).map((t) => (t ?? "").trim()).filter(Boolean).slice(0, 20);
  const tags = [...new Set(input.tags ?? [])].filter((t) => typeof t === "string").slice(0, 10);
  const repeatDays = REPEAT_OPTIONS.some((o) => o.days === input.repeatDays) ? input.repeatDays! : null;
  const hasVideo = media.some(isVideo);
  if (hasVideo && media.length > 1) return fail("Une vidéo ne peut pas être accompagnée d'autres médias.");
  const channelIds = [...new Set(input.channelIds ?? [])];
  const channels = await db.channel.findMany({ where: { id: { in: channelIds }, disabled: false } });
  // Texte réellement publié sur un canal : sa version propre si elle existe et diffère du global.
  const override = (id: string) => {
    const text = input.overrides?.[id]?.trim();
    return text && text !== content ? text : null;
  };

  if (input.mode !== "draft") {
    if (!content && media.length === 0) return fail("Écris quelque chose avant de publier.");
    if (channels.length === 0) return fail("Choisis au moins un canal.");
    for (const c of channels) {
      const meta = providerMeta(c.provider);
      const over = countChars(override(c.id) ?? content) - meta.maxLength;
      if (over > 0) return fail(`Trop long pour ${meta.name} : ${over} caractère${over > 1 ? "s" : ""} en trop.`);
      if (meta.thread) {
        const long = thread.findIndex((part) => countChars(part) > meta.maxLength);
        if (long >= 0) return fail(`La partie ${long + 2} du fil est trop longue pour ${meta.name}.`);
      }
      if (meta.media.requires === "video" && !hasVideo) return fail(`${meta.name} demande une vidéo.`);
      if (meta.media.requires === "media" && media.length === 0) return fail(`${meta.name} demande une image ou une vidéo.`);
      if (hasVideo && !meta.media.video) return fail(`La vidéo n'est pas encore prise en charge sur ${meta.name}.`);
      if (meta.options?.includes("title") && !settings.title?.trim()) return fail(`Donne un titre à ta vidéo ${meta.name}.`);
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
  const data = {
    content,
    media: JSON.stringify(media),
    settings: JSON.stringify(settings),
    thread: JSON.stringify(thread),
    tags: JSON.stringify(tags),
    repeatDays,
    status,
    scheduledAt,
  };
  const targets = channels.map((c) => ({ channelId: c.id, content: override(c.id) }));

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
    id,
    notice: input.mode === "draft" ? "Brouillon enregistré." : "Post programmé.",
  };
  if (input.mode === "now") {
    await spawnNext(id);
    result = summarize(await publishPost(id));
    if (result.ok) result.id = id;
  }
  refresh();
  return result;
}

export async function retryPost(id: string): Promise<Result> {
  const denied = await deny("MEMBER");
  if (denied) return denied;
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
  const denied = await deny("MEMBER");
  if (denied) return denied;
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
  const denied = await deny("MEMBER");
  if (denied) return denied;
  const deleted = await db.post.deleteMany({ where: { id, status: { not: "PUBLISHING" } } });
  if (deleted.count === 0) return fail("Publication en cours, réessaie dans un instant.");
  refresh();
  return { ok: true, notice: "Post supprimé." };
}

// ───────── Médiathèque ─────────

export async function fetchMedia(): Promise<MediaDTO[]> {
  if (await deny("VIEWER")) return [];
  return listMedia();
}

export async function deleteMedia(id: string): Promise<Result> {
  const denied = await deny("MEMBER");
  if (denied) return denied;
  if (!isSafeMediaId(id)) return fail("Média introuvable.");
  const used = await db.post.count({
    where: { media: { contains: id }, status: { in: ["DRAFT", "SCHEDULED", "PUBLISHING"] } },
  });
  if (used > 0) {
    return fail(`Ce média est utilisé dans ${used} post${used > 1 ? "s" : ""} pas encore publié${used > 1 ? "s" : ""}.`);
  }
  await db.media.deleteMany({ where: { id } });
  await unlink(mediaPath(id)).catch(() => null);
  refresh();
  return { ok: true, notice: "Média supprimé." };
}

// ───────── Signatures et sets ─────────

export async function saveSignature(input: {
  id?: string;
  name: string;
  content: string;
  isDefault: boolean;
  kind?: "signature" | "hashtags";
}): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  const name = (input.name ?? "").trim().slice(0, 60);
  const hashtags = input.kind === "hashtags";
  let content = (input.content ?? "").trim().slice(0, 2000);
  if (hashtags) {
    // On accepte « mot, #mot autre » et on range tout en « #mot #mot #autre », sans doublon.
    const words = content.split(/[\s,;]+/).map((w) => w.replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "")).filter(Boolean);
    content = [...new Set(words)].slice(0, 60).map((w) => `#${w}`).join(" ");
  }
  if (!name || !content) return fail(hashtags ? "Donne un nom et au moins un hashtag." : "Donne un nom et un contenu à la signature.");
  const isDefault = !hashtags && !!input.isDefault;
  if (isDefault) await db.signature.updateMany({ data: { isDefault: false } });
  const data = { name, content, isDefault, kind: hashtags ? "hashtags" : "signature" };
  if (input.id) await db.signature.update({ where: { id: input.id }, data });
  else await db.signature.create({ data });
  refresh();
  return { ok: true, notice: hashtags ? "Groupe de hashtags enregistré." : "Signature enregistrée." };
}

export async function deleteSignature(id: string): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  await db.signature.deleteMany({ where: { id } });
  refresh();
  return { ok: true, notice: "Signature supprimée." };
}

export async function saveSet(input: { id?: string; name: string; channelIds: string[] }): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  const name = (input.name ?? "").trim().slice(0, 60);
  const ids = [...new Set(input.channelIds ?? [])];
  if (!name) return fail("Donne un nom au set.");
  if (ids.length === 0) return fail("Choisis au moins un canal.");
  const data = { name, channelIds: JSON.stringify(ids) };
  if (input.id) await db.channelSet.update({ where: { id: input.id }, data });
  else await db.channelSet.create({ data });
  refresh();
  return { ok: true, notice: "Set enregistré." };
}

export async function deleteSet(id: string): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  await db.channelSet.deleteMany({ where: { id } });
  refresh();
  return { ok: true, notice: "Set supprimé." };
}

// ───────── Tags ─────────

const TAG_COLORS = ["#5b8cff", "#1fc48c", "#f0b429", "#ff5c9a", "#8b7cff", "#22d3ee", "#ff6b70", "#c8f53c"];

export async function createTag(rawName: string): Promise<Result> {
  const denied = await deny("MEMBER");
  if (denied) return denied;
  const name = (rawName ?? "").trim().slice(0, 24);
  if (!name) return fail("Donne un nom au tag.");
  const existing = await db.tag.findUnique({ where: { name } });
  if (existing) return { ok: true, id: existing.id };
  const color = TAG_COLORS[(await db.tag.count()) % TAG_COLORS.length];
  const tag = await db.tag.create({ data: { name, color } });
  refresh();
  return { ok: true, id: tag.id };
}

export async function deleteTag(id: string): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  await db.tag.deleteMany({ where: { id } });
  refresh();
  return { ok: true, notice: "Tag supprimé." };
}

// ───────── Réglages d'un canal : désactivation, créneaux, client, plugs ─────────

/** Seuil de likes d'un plug : un entier de 1 à 1 000 000, sinon désactivé. */
const threshold = (n: unknown) => (typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 1_000_000 ? n : null);

export async function updateChannel(
  id: string,
  input: {
    disabled: boolean;
    slots: string[];
    customer: string;
    plugRepost?: number | null;
    plugComment?: number | null;
    plugCommentText?: string;
  },
): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  const slots = [...new Set((input.slots ?? []).filter((s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s)))].sort().slice(0, 24);
  const name = (input.customer ?? "").trim().slice(0, 40);
  const customer = name
    ? await db.customer.upsert({ where: { name }, create: { name }, update: {} })
    : null;
  const updated = await db.channel.updateMany({
    where: { id },
    data: {
      disabled: !!input.disabled,
      slots: JSON.stringify(slots),
      customerId: customer?.id ?? null,
      plugRepost: threshold(input.plugRepost),
      plugComment: threshold(input.plugComment),
      plugCommentText: (input.plugCommentText ?? "").trim().slice(0, 500),
    },
  });
  if (updated.count === 0) return fail("Canal introuvable.");
  // Un client sans canal n'a plus de raison d'exister.
  await db.customer.deleteMany({ where: { channels: { none: {} } } });
  refresh();
  return { ok: true, notice: "Canal mis à jour." };
}

// ───────── Aperçu public et validation ─────────

/** Crée (ou retrouve) le jeton du lien d'aperçu public d'un post. */
export async function sharePost(id: string): Promise<Result> {
  const denied = await deny("MEMBER");
  if (denied) return denied;
  const post = await db.post.findUnique({ where: { id }, select: { previewToken: true } });
  if (!post) return fail("Post introuvable.");
  const token = post.previewToken ?? randomBytes(18).toString("base64url");
  if (!post.previewToken) await db.post.update({ where: { id }, data: { previewToken: token } });
  refresh();
  return { ok: true, value: token };
}

/** Appelé depuis la page publique : n'importe qui possédant le lien peut commenter. */
export async function addPreviewComment(token: string, rawAuthor: string, rawContent: string): Promise<Result> {
  const author = (rawAuthor ?? "").trim().slice(0, 60);
  const content = (rawContent ?? "").trim().slice(0, 2000);
  if (!author || !content) return fail("Indique ton nom et ton commentaire.");
  const post = await db.post.findUnique({ where: { previewToken: token || "-" }, select: { id: true } });
  if (!post) return fail("Ce lien d'aperçu n'est plus valable.");
  if ((await db.postComment.count({ where: { postId: post.id } })) >= 200) return fail("Trop de commentaires sur ce post.");
  await db.postComment.create({ data: { postId: post.id, author, content } });
  refresh();
  return { ok: true, notice: "Commentaire envoyé." };
}

// ───────── API publique et webhooks ─────────

/** Génère une nouvelle clé d'API (l'ancienne cesse de fonctionner). Elle n'est montrée qu'une fois. */
export async function generateApiKey(): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  const key = `cx_${randomBytes(30).toString("base64url")}`;
  const value = hashKey(key);
  await db.setting.upsert({ where: { key: API_KEY_SETTING }, create: { key: API_KEY_SETTING, value }, update: { value } });
  refresh();
  return { ok: true, value: key };
}

export async function addWebhook(rawUrl: string): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  let url: URL;
  try {
    url = new URL((rawUrl ?? "").trim());
  } catch {
    return fail("Adresse invalide.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return fail("L'adresse doit commencer par https://.");
  if ((await db.webhook.count()) >= 10) return fail("10 webhooks maximum.");
  await db.webhook.create({ data: { url: url.toString() } });
  refresh();
  return { ok: true, notice: "Webhook ajouté." };
}

export async function deleteWebhook(id: string): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  await db.webhook.deleteMany({ where: { id } });
  refresh();
  return { ok: true, notice: "Webhook supprimé." };
}

// ───────── Flux RSS ─────────

export async function addFeed(rawUrl: string, channelIds: string[]): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  const url = isPublicUrl(rawUrl ?? "");
  if (!url) return fail("Adresse de flux invalide.");
  const ids = [...new Set(channelIds ?? [])];
  if (ids.length === 0) return fail("Choisis au moins un canal pour ce flux.");
  if ((await db.feed.count()) >= 20) return fail("20 flux maximum.");
  let title: string;
  try {
    const feed = await fetchFeed(url.toString());
    if (feed.items.length === 0) return fail("Cette adresse ne ressemble pas à un flux RSS ou Atom.");
    title = feed.title || url.hostname;
  } catch {
    return fail("Impossible de lire ce flux. Vérifie l'adresse.");
  }
  await db.feed.create({ data: { url: url.toString(), title: title.slice(0, 80), channelIds: JSON.stringify(ids) } });
  refresh();
  return { ok: true, notice: `Flux « ${title.slice(0, 40)} » ajouté. Les prochains articles deviendront des brouillons.` };
}

export async function deleteFeed(id: string): Promise<Result> {
  const denied = await deny("ADMIN");
  if (denied) return denied;
  await db.feed.deleteMany({ where: { id } });
  refresh();
  return { ok: true, notice: "Flux supprimé." };
}
