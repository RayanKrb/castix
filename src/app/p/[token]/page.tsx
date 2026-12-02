import { notFound } from "next/navigation";
import { PreviewComments } from "@/components/preview-comments";
import { Logo, MediaThumb, ProviderDot, StatusBadge } from "@/components/ui";
import { db } from "@/lib/db";
import { parseMedia } from "@/lib/media";
import { type PostStatus, parseList, parseSettings } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Aperçu du post", robots: { index: false } };

const WHEN = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short" });

/** Page publique : montre un seul post à qui possède le lien, et recueille des commentaires. */
export default async function PreviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const post = await db.post.findUnique({
    where: { previewToken: token },
    include: { targets: { include: { channel: true } }, comments: { orderBy: { createdAt: "asc" } } },
  });
  if (!post) notFound();

  const media = parseMedia(post.media);
  const thread = parseList(post.thread);
  const { title } = parseSettings(post.settings);

  return (
    <main className="mx-auto flex min-h-dvh max-w-[620px] flex-col gap-6 px-4 py-10">
      <Logo />

      <article className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge status={post.status as PostStatus} />
          {post.scheduledAt && <span className="text-[13px] capitalize text-sub">{WHEN.format(post.scheduledAt)}</span>}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {post.targets.map((t) => (
            <span key={t.id} className="flex h-7 items-center gap-1.5 rounded-full bg-muted pl-1 pr-2.5 text-xs font-medium">
              <ProviderDot provider={t.channel.provider} size={20} />
              {t.channel.name}
            </span>
          ))}
        </div>

        {title && <h1 className="text-lg font-semibold leading-snug">{title}</h1>}
        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{post.content}</p>

        {media.length > 0 && (
          <div className={media.length > 1 ? "grid grid-cols-2 gap-1 overflow-hidden rounded-2xl" : "overflow-hidden rounded-2xl"}>
            {media.map((m) => (
              <MediaThumb key={m.id} media={m} className="max-h-[520px] w-full bg-muted object-cover" />
            ))}
          </div>
        )}

        {thread.map((part, i) => (
          <p key={i} className="whitespace-pre-wrap break-words border-l-2 border-line pl-3 text-sm leading-relaxed text-sub">
            {part}
          </p>
        ))}

        {post.targets
          .filter((t) => t.content)
          .map((t) => (
            <div key={t.id} className="rounded-2xl bg-muted/60 p-3">
              <p className="pb-1 text-xs font-medium text-sub">Version pour {t.channel.name}</p>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{t.content}</p>
            </div>
          ))}
      </article>

      <PreviewComments
        token={token}
        comments={post.comments.map((c) => ({
          id: c.id,
          author: c.author,
          content: c.content,
          createdAt: c.createdAt.toISOString(),
        }))}
      />
    </main>
  );
}
