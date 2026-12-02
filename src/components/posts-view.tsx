"use client";

import { ExternalLink, LoaderCircle, PenLine, Repeat, RotateCw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deletePost, retryPost } from "@/lib/actions";
import { type PostDTO, type PostStatus, REPEAT_OPTIONS } from "@/lib/types";
import { useApp } from "./app-context";
import { Button, ChannelAvatar, LocalTime, MediaThumb, StatusBadge, cn } from "./ui";

const FILTERS: { id: string; label: string; match: PostStatus[] }[] = [
  { id: "all", label: "Tous", match: [] },
  { id: "scheduled", label: "Programmés", match: ["SCHEDULED", "PUBLISHING"] },
  { id: "published", label: "Publiés", match: ["PUBLISHED", "PARTIAL"] },
  { id: "draft", label: "Brouillons", match: ["DRAFT"] },
  { id: "failed", label: "Échecs", match: ["FAILED", "PARTIAL"] },
];

export function PostsView({ posts }: { posts: PostDTO[] }) {
  const { channels, tags, openComposer, report } = useApp();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [filter, setFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const count = (match: PostStatus[]) => (match.length ? posts.filter((p) => match.includes(p.status)).length : posts.length);
  const active = FILTERS.find((f) => f.id === filter)!;
  const shown = posts.filter(
    (p) => (!active.match.length || active.match.includes(p.status)) && (!tagFilter || p.tags.includes(tagFilter)),
  );

  async function run(key: string, action: () => ReturnType<typeof deletePost>) {
    setBusy(key);
    report(await action());
    setBusy(null);
    startTransition(() => router.refresh());
  }

  return (
    <div className="mx-auto flex max-w-[920px] flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Publications</h1>
          <p className="text-sm text-sub">Tout ce que tu as écrit, programmé et diffusé.</p>
        </div>
        <Button variant="primary" onClick={() => openComposer()}>
          <PenLine className="size-4" />
          Nouveau post
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            aria-pressed={filter === f.id}
            className={cn(
              "flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition",
              filter === f.id ? "bg-fg text-bg" : "bg-muted text-sub hover:text-fg",
            )}
          >
            {f.label}
            <span className="font-mono text-xs tabular-nums opacity-70">{count(f.match)}</span>
          </button>
        ))}
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {tags.map((t) => {
            const on = tagFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => setTagFilter(on ? null : t.id)}
                className={cn(
                  "flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition",
                  on ? "border-transparent text-fg" : "border-line text-sub hover:text-fg",
                )}
                style={on ? { background: `color-mix(in srgb, ${t.color} 22%, transparent)` } : undefined}
              >
                <span className="size-2 rounded-full" style={{ background: t.color }} />
                {t.name}
              </button>
            );
          })}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="grid place-items-center gap-3 rounded-3xl border border-dashed border-line px-6 py-20 text-center">
          <p className="text-lg font-semibold">{posts.length === 0 ? "Rien pour l'instant" : "Aucun post dans cette vue"}</p>
          <p className="max-w-sm text-sm text-sub">
            {posts.length === 0
              ? "Écris ton premier post, choisis tes canaux, et laisse Castix le diffuser à l'heure."
              : "Change de filtre pour voir le reste de tes publications."}
          </p>
          {posts.length === 0 && (
            <Button variant="primary" onClick={() => openComposer()}>
              Écrire un post
            </Button>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((post) => {
            const when = post.status === "PUBLISHED" || post.status === "PARTIAL" ? post.publishedAt : post.scheduledAt;
            return (
              <li
                key={post.id}
                className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4 transition hover:shadow-card"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge status={post.status} />
                  {when && <LocalTime iso={when} className="text-[13px] capitalize text-sub" />}
                  {post.repeatDays && (
                    <span className="flex items-center gap-1 text-xs text-sub">
                      <Repeat className="size-3" />
                      {REPEAT_OPTIONS.find((o) => o.days === post.repeatDays)?.label}
                    </span>
                  )}
                  {post.thread.length > 0 && (
                    <span className="text-xs text-sub">
                      Fil de {post.thread.length + 1} parties
                    </span>
                  )}
                  {tags
                    .filter((t) => post.tags.includes(t.id))
                    .map((t) => (
                      <span
                        key={t.id}
                        className="rounded-full px-2 py-0.5 text-xs font-medium"
                        style={{ background: `color-mix(in srgb, ${t.color} 22%, transparent)` }}
                      >
                        {t.name}
                      </span>
                    ))}
                  <div className="ml-auto flex items-center gap-0.5">
                    {(post.status === "FAILED" || post.status === "PARTIAL") && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy !== null}
                        onClick={() => run(`retry-${post.id}`, () => retryPost(post.id))}
                      >
                        {busy === `retry-${post.id}` ? (
                          <LoaderCircle className="size-3.5 animate-spin" />
                        ) : (
                          <RotateCw className="size-3.5" />
                        )}
                        Réessayer
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => openComposer({ post })}>
                      Ouvrir
                    </Button>
                    <Button
                      variant="danger"
                      size="icon"
                      className="size-8"
                      aria-label="Supprimer"
                      disabled={busy !== null || post.status === "PUBLISHING"}
                      onClick={() => run(`delete-${post.id}`, () => deletePost(post.id))}
                    >
                      {busy === `delete-${post.id}` ? (
                        <LoaderCircle className="size-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="size-3.5" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="flex gap-3">
                  {post.media[0] && (
                    <MediaThumb media={post.media[0]} className="size-16 shrink-0 rounded-2xl bg-muted object-cover" />
                  )}
                  <div className="min-w-0">
                    {post.settings.title && <p className="truncate font-semibold">{post.settings.title}</p>}
                    <p className="line-clamp-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                      {post.content || <span className="text-faint">Sans texte</span>}
                    </p>
                  </div>
                </div>

                {post.targets.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {post.targets.map((t) => {
                      const c = channels.find((x) => x.id === t.channelId);
                      if (!c) return null;
                      const inner = (
                        <>
                          <ChannelAvatar channel={c} size={20} />
                          <span className="max-w-[160px] truncate">{c.name}</span>
                          {t.url && <ExternalLink className="size-3 text-sub" />}
                        </>
                      );
                      const cls = cn(
                        "flex h-7 items-center gap-1.5 rounded-full py-0.5 pl-1 pr-2.5 text-xs font-medium",
                        t.status === "FAILED" ? "bg-bad-soft text-bad" : "bg-muted",
                      );
                      return t.url ? (
                        <a key={t.id} href={t.url} target="_blank" rel="noreferrer" className={cn(cls, "hover:bg-line")}>
                          {inner}
                        </a>
                      ) : (
                        <span key={t.id} className={cls} title={t.error ?? undefined}>
                          {inner}
                        </span>
                      );
                    })}
                  </div>
                )}

                {post.targets.some((t) => t.error) && (
                  <ul className="flex flex-col gap-0.5 text-[13px] text-bad">
                    {post.targets
                      .filter((t) => t.error)
                      .map((t) => (
                        <li key={t.id}>
                          {channels.find((c) => c.id === t.channelId)?.name ?? "Canal"} — {t.error}
                        </li>
                      ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
