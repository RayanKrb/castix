import { db } from "./db";

const DAY = 86_400_000;

/**
 * Post récurrent : crée la prochaine occurrence (même contenu, mêmes canaux) au moment où
 * l'occurrence courante part en publication. À n'appeler qu'une fois par post, juste après
 * l'avoir réservé (pas lors d'une reprise d'échec), sinon la série se dédouble.
 */
export async function spawnNext(postId: string) {
  const post = await db.post.findUnique({ where: { id: postId }, include: { targets: true } });
  if (!post?.repeatDays || !post.scheduledAt) return;

  const step = post.repeatDays * DAY;
  let next = post.scheduledAt.getTime() + step;
  // Si le serveur était éteint, on saute les occurrences manquées plutôt que de tout publier d'un coup.
  while (next <= Date.now()) next += step;

  await db.post.create({
    data: {
      content: post.content,
      media: post.media,
      settings: post.settings,
      thread: post.thread,
      tags: post.tags,
      repeatDays: post.repeatDays,
      status: "SCHEDULED",
      scheduledAt: new Date(next),
      targets: { create: post.targets.map((t) => ({ channelId: t.channelId, content: t.content })) },
    },
  });
}
