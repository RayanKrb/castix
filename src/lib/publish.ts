import { unseal } from "./crypto";
import { db } from "./db";
import { mediaPath, parseMedia } from "./media";
import { getProvider } from "./providers";
import { type Credentials, ProviderError } from "./providers/types";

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

  const media = parseMedia(post.media).map((m) => ({ path: mediaPath(m.id), name: m.name, mime: m.mime }));

  for (const target of post.targets) {
    if (target.status === "PUBLISHED") continue;
    try {
      const provider = getProvider(target.channel.provider);
      const credentials = unseal<Credentials>(target.channel.credentials);
      const { url } = await provider.publish(credentials, { text: post.content, media });
      await db.postTarget.update({
        where: { id: target.id },
        data: { status: "PUBLISHED", url: url ?? null, error: null, publishedAt: new Date() },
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
  return { status, targets };
}
