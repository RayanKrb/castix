import { db } from "./db";

type Outcome = {
  status: string;
  targets: { status: string; url: string | null; error: string | null; channel: { name: string; provider: string } }[];
};

/** Prévient les webhooks enregistrés du résultat d'une publication. N'attend pas les réponses. */
export async function fireWebhooks(postId: string, outcome: Outcome) {
  const hooks = await db.webhook.findMany();
  if (hooks.length === 0) return;
  const post = await db.post.findUnique({ where: { id: postId } });
  if (!post) return;

  const body = JSON.stringify({
    event: `post.${outcome.status.toLowerCase()}`,
    post: {
      id: post.id,
      content: post.content,
      status: outcome.status,
      scheduledAt: post.scheduledAt,
      publishedAt: post.publishedAt,
      targets: outcome.targets.map((t) => ({
        channel: t.channel.name,
        provider: t.channel.provider,
        status: t.status,
        url: t.url,
        error: t.error,
      })),
    },
  });
  for (const hook of hooks) {
    fetch(hook.url, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "Castix-Webhook" },
      body,
      signal: AbortSignal.timeout(10_000),
    }).catch((e) => console.error(`[castix] webhook ${new URL(hook.url).host}`, e?.message ?? e));
  }
}
