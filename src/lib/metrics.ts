import { db } from "./db";
import { getProvider } from "./providers";
import { ProviderError } from "./providers/types";
import { freshCredentials } from "./publish";

const DAY = 86_400_000;

/**
 * Relève l'engagement (likes, partages, commentaires, vues) des posts récents sur les réseaux qui le
 * permettent, puis applique les « plugs » du canal : republier ou commenter au-delà d'un seuil de likes.
 */
export async function refreshMetrics() {
  const targets = await db.postTarget.findMany({
    where: {
      status: "PUBLISHED",
      ref: { not: null },
      publishedAt: { gt: new Date(Date.now() - 14 * DAY) },
      OR: [{ metricsAt: null }, { metricsAt: { lt: new Date(Date.now() - 30 * 60_000) } }],
    },
    include: { channel: true },
    orderBy: { metricsAt: "asc" },
    take: 30,
  });

  for (const target of targets) {
    const provider = getProvider(target.channel.provider);
    if (!provider.metrics || !target.ref) continue;
    try {
      const credentials = await freshCredentials(provider, target.channel);
      const m = await provider.metrics(credentials, target.ref);
      let plugged = target.plugged;
      const recent = !!target.publishedAt && target.publishedAt.getTime() > Date.now() - 7 * DAY;

      // Plugs : une seule fois par post, et seulement pendant sa première semaine.
      const { plugRepost, plugComment, plugCommentText } = target.channel;
      if (recent && plugRepost && m.likes >= plugRepost && !plugged.includes("repost") && provider.repost) {
        await provider.repost(credentials, target.ref);
        plugged += "repost,";
      }
      if (recent && plugComment && plugCommentText && m.likes >= plugComment && !plugged.includes("comment") && provider.reply) {
        await provider.reply(credentials, target.ref, plugCommentText);
        plugged += "comment,";
      }

      await db.postTarget.update({
        where: { id: target.id },
        data: { likes: m.likes, shares: m.shares, comments: m.comments, views: m.views ?? 0, metricsAt: new Date(), plugged },
      });
    } catch (e) {
      if (!(e instanceof ProviderError)) console.error(`[castix] mesures ${target.channel.provider}`, e);
      // On note le passage pour ne pas réessayer en boucle un post supprimé ou un jeton expiré.
      await db.postTarget.update({ where: { id: target.id }, data: { metricsAt: new Date() } });
    }
  }
}
