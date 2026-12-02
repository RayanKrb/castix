import { getClient, publicOrigin } from "./apps";
import { seal, unseal } from "./crypto";
import { db } from "./db";
import { mediaPath, parseMedia } from "./media";
import { getProvider } from "./providers";
import { type Credentials, type Provider, ProviderError } from "./providers/types";
import { parseList, parseSettings } from "./types";
import { fireWebhooks } from "./webhooks";

/** Renouvelle le jeton OAuth s'il expire dans les deux minutes, et enregistre le nouveau. */
export async function freshCredentials(provider: Provider, channel: { id: string; credentials: string }) {
  const credentials = unseal<Credentials>(channel.credentials);
  const expiresAt = Number(credentials.expiresAt);
  if (!provider.oauth?.refresh || !expiresAt || expiresAt > Date.now() + 120_000) return credentials;
  const client = await getClient(provider.id);
  if (!client) throw new ProviderError("Les clés de l'application ont été retirées : reconfigure ce réseau.");
  const renewed = await provider.oauth.refresh(credentials, client);
  await db.channel.update({ where: { id: channel.id }, data: { credentials: seal(renewed) } });
  return renewed;
}

/**
 * Publie un post sur chacune de ses cibles pas encore publiées.
 * Le post doit déjà être passé à PUBLISHING par l'appelant (c'est ce qui évite les doublons).
 */
export async function publishPost(postId: string) {
  const post = await db.post.findUnique({
    where: { id: postId },
    include: { targets: { include: { channel: true } } },
  });
  if (!post) return null;

  const origin = publicOrigin();
  const settings = parseSettings(post.settings);
  const thread = parseList(post.thread);
  const media = parseMedia(post.media).map((m) => ({
    path: mediaPath(m.id),
    name: m.name,
    mime: m.mime,
    size: m.size,
    url: origin ? `${origin}/api/media/${m.id}` : undefined,
  }));

  for (const target of post.targets) {
    if (target.status === "PUBLISHED") continue;
    try {
      const provider = getProvider(target.channel.provider);
      const credentials = await freshCredentials(provider, target.channel);
      const { url, ref } = await provider.publish(credentials, { text: target.content ?? post.content, media, ...settings });

      // Le premier post est en ligne : la suite du fil ne doit pas le faire passer en échec.
      let note: string | null = null;
      if (thread.length > 0 && provider.reply && ref !== undefined) {
        try {
          let parent = ref;
          for (const part of thread) parent = await provider.reply(credentials, parent, part);
        } catch (e) {
          if (!(e instanceof ProviderError)) console.error(`[castix] fil ${target.channel.provider}`, e);
          note = `Post publié, mais la suite du fil a échoué : ${e instanceof ProviderError ? e.message : "erreur inattendue."}`;
        }
      }
      await db.postTarget.update({
        where: { id: target.id },
        data: { status: "PUBLISHED", url: url ?? null, ref: ref ?? null, error: note, publishedAt: new Date() },
      });
    } catch (e) {
      if (!(e instanceof ProviderError)) console.error(`[castix] publication ${target.channel.provider}`, e);
      const error = e instanceof ProviderError ? e.message : "Erreur inattendue pendant la publication.";
      await db.postTarget.update({ where: { id: target.id }, data: { status: "FAILED", error } });
    }
  }

  const targets = await db.postTarget.findMany({ where: { postId }, include: { channel: true } });
  const done = targets.filter((t) => t.status === "PUBLISHED").length;
  const status = targets.length > 0 && done === targets.length ? "PUBLISHED" : done > 0 ? "PARTIAL" : "FAILED";
  await db.post.update({
    where: { id: postId },
    data: { status, publishedAt: done > 0 ? (post.publishedAt ?? new Date()) : null },
  });
  void fireWebhooks(postId, { status, targets }).catch(() => null);
  return { status, targets };
}
