import { db } from "./db";
import { publishPost } from "./publish";
import { spawnNext } from "./repeat";

const TICK_MS = 20_000;
const g = globalThis as unknown as { __castixScheduler?: boolean; __castixTicking?: boolean };

/** Publie tous les posts programmés dont l'heure est passée. */
export async function tick() {
  if (g.__castixTicking) return;
  g.__castixTicking = true;
  try {
    const due = await db.post.findMany({
      where: { status: "SCHEDULED", scheduledAt: { lte: new Date() } },
      select: { id: true },
      orderBy: { scheduledAt: "asc" },
      take: 20,
    });
    for (const { id } of due) {
      // Réservation atomique : si un autre passage a déjà pris le post, count vaut 0.
      const claimed = await db.post.updateMany({
        where: { id, status: "SCHEDULED" },
        data: { status: "PUBLISHING" },
      });
      if (claimed.count === 1) {
        await spawnNext(id);
        await publishPost(id);
      }
    }
  } catch (e) {
    console.error("[castix] scheduler", e);
  } finally {
    g.__castixTicking = false;
  }
}

export async function startScheduler() {
  if (g.__castixScheduler) return;
  g.__castixScheduler = true;
  // Un post resté en PUBLISHING vient d'un arrêt en pleine publication : on le signale plutôt que de republier à l'aveugle.
  await db.post
    .updateMany({ where: { status: "PUBLISHING" }, data: { status: "FAILED" } })
    .catch((e) => console.error("[castix] scheduler", e));
  setInterval(tick, TICK_MS).unref();
  void tick();
}
