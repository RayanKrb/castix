"use client";

import { ChevronLeft, ChevronRight, ListTree, Plus, Repeat } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { reschedulePost } from "@/lib/actions";
import type { PostDTO } from "@/lib/types";
import { useApp } from "./app-context";
import { DayView } from "./day-view";
import { Button, ChannelAvatar, MediaThumb, STATUS, cn, fmtTime, useMounted } from "./ui";

type View = "day" | "week" | "month";
const DND = "application/x-castix-post";
const MOVABLE = ["DRAFT", "SCHEDULED"];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfWeek = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

const WEEKDAY = new Intl.DateTimeFormat("fr-FR", { weekday: "short" });
const MONTH = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
const DAY_MONTH = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const DAY_MONTH_YEAR = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const FULL_DAY = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const postDate = (p: PostDTO) => (p.scheduledAt ?? p.publishedAt ? new Date((p.scheduledAt ?? p.publishedAt)!) : null);

export function Calendar({ posts }: { posts: PostDTO[] }) {
  const mounted = useMounted();
  const { channels, customers, openComposer, report } = useApp();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => new Date());
  const [over, setOver] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  // Canaux visibles : ceux du client choisi, ou tous.
  const scoped = useMemo(
    () => channels.filter((c) => !customerId || c.customerId === customerId),
    [channels, customerId],
  );
  const scopedIds = useMemo(() => new Set(scoped.map((c) => c.id)), [scoped]);
  // Position appliquée tout de suite pendant que le serveur enregistre le déplacement.
  const [moved, setMoved] = useState<Record<string, string>>({});

  const byDay = useMemo(() => {
    const map = new Map<string, { post: PostDTO; at: Date }[]>();
    for (const post of posts) {
      if (customerId && !post.targets.some((t) => scopedIds.has(t.channelId))) continue;
      const at = moved[post.id] ? new Date(moved[post.id]) : postDate(post);
      if (!at) continue;
      const k = dayKey(at);
      map.set(k, [...(map.get(k) ?? []), { post, at }]);
    }
    for (const list of map.values()) list.sort((a, b) => a.at.getTime() - b.at.getTime());
    return map;
  }, [posts, moved, customerId, scopedIds]);

  const today = startOfDay(new Date());
  const days =
    view === "week"
      ? Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i))
      : Array.from({ length: 42 }, (_, i) => addDays(startOfWeek(new Date(anchor.getFullYear(), anchor.getMonth(), 1)), i));

  const title =
    view === "month"
      ? MONTH.format(anchor)
      : view === "day"
        ? FULL_DAY.format(anchor)
        : `${DAY_MONTH.format(days[0])} – ${DAY_MONTH_YEAR.format(days[6])}`;

  const shift = (dir: number) =>
    setAnchor((a) =>
      view === "day" ? addDays(a, dir) : view === "week" ? addDays(a, 7 * dir) : new Date(a.getFullYear(), a.getMonth() + dir, 1),
    );

  function createOn(day: Date) {
    const date = new Date(day);
    if (dayKey(day) === dayKey(today)) date.setHours(new Date().getHours() + 1, 0, 0, 0);
    else date.setHours(10, 0, 0, 0);
    openComposer({ date });
  }

  async function drop(day: Date, e: React.DragEvent) {
    e.preventDefault();
    setOver(null);
    const id = e.dataTransfer.getData(DND);
    const post = posts.find((p) => p.id === id);
    const from = post && postDate(post);
    if (!post || !from || dayKey(from) === dayKey(day)) return;
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate(), from.getHours(), from.getMinutes());
    setMoved((m) => ({ ...m, [id]: next.toISOString() }));
    const result = await reschedulePost(id, next.toISOString());
    report(result);
    startTransition(() => {
      router.refresh();
      setMoved((m) => {
        const { [id]: _, ...rest } = m;
        return rest;
      });
    });
  }

  const dropProps = (day: Date) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes(DND) || day < today) return;
      e.preventDefault();
      setOver(dayKey(day));
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
    },
    onDrop: (e: React.DragEvent) => drop(day, e),
  });

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-semibold tracking-tight">Calendrier</h1>
          <p className="text-sm capitalize text-sub">{mounted ? title : " "}</p>
        </div>
        {customers.length > 0 && (
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            aria-label="Filtrer par client"
            className="h-10 rounded-full border border-line bg-surface px-3.5 text-sm font-medium outline-none"
          >
            <option value="">Tous les clients</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <div className="flex h-10 items-center rounded-full bg-muted p-1 text-sm font-medium">
          {(["day", "week", "month"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={cn("h-8 rounded-full px-3.5 transition", view === v ? "bg-surface shadow-sm" : "text-sub hover:text-fg")}
            >
              {v === "day" ? "Jour" : v === "week" ? "Semaine" : "Mois"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={() => shift(-1)} aria-label="Précédent">
            <ChevronLeft className="size-[18px]" />
          </Button>
          <Button variant="outline" onClick={() => setAnchor(new Date())}>
            Aujourd'hui
          </Button>
          <Button variant="outline" size="icon" onClick={() => shift(1)} aria-label="Suivant">
            <ChevronRight className="size-[18px]" />
          </Button>
        </div>
      </div>

      {channels.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-accent-soft px-5 py-4">
          <div>
            <p className="font-semibold">Connecte ton premier canal</p>
            <p className="text-sm text-sub">Bluesky, Mastodon, Discord ou Telegram : une minute suffit, puis tu programmes.</p>
          </div>
          <Link
            href="/channels"
            className="inline-flex h-10 items-center rounded-full bg-accent px-4 text-sm font-medium text-white transition hover:brightness-110"
          >
            Connecter un canal
          </Link>
        </div>
      )}

      {!mounted ? (
        <div className="h-[60vh] animate-pulse rounded-3xl bg-muted/60" />
      ) : view === "day" ? (
        <DayView
          day={startOfDay(anchor)}
          items={byDay.get(dayKey(anchor)) ?? []}
          channels={scoped.filter((c) => !c.disabled)}
          onCreate={(date) => openComposer({ date })}
          renderPost={(post, at) => <PostChip post={post} at={at} />}
        />
      ) : view === "week" ? (
        <div className="overflow-x-auto pb-2">
          <div className="grid min-w-[980px] grid-cols-7 gap-2">
            {days.map((day) => {
              const k = dayKey(day);
              const items = byDay.get(k) ?? [];
              const isToday = k === dayKey(today);
              const past = day < today;
              return (
                <section
                  key={k}
                  {...dropProps(day)}
                  className={cn(
                    "group/day flex min-h-[64vh] flex-col rounded-3xl border p-2 transition",
                    over === k ? "border-accent bg-accent-soft" : "border-line bg-surface",
                    past && "bg-transparent",
                  )}
                >
                  <header className="flex items-center justify-between px-1.5 pb-2 pt-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "grid size-8 place-items-center rounded-full text-sm font-semibold tabular-nums",
                          isToday ? "bg-accent text-white" : past ? "text-faint" : "text-fg",
                        )}
                      >
                        {day.getDate()}
                      </span>
                      <span className={cn("text-xs font-medium capitalize", isToday ? "text-accent" : "text-sub")}>
                        {WEEKDAY.format(day).replace(".", "")}
                      </span>
                    </div>
                    {!past && (
                      <button
                        type="button"
                        onClick={() => createOn(day)}
                        aria-label={`Nouveau post le ${DAY_MONTH.format(day)}`}
                        className="grid size-7 place-items-center rounded-full text-sub opacity-0 transition hover:bg-muted hover:text-fg focus-visible:opacity-100 group-hover/day:opacity-100"
                      >
                        <Plus className="size-4" />
                      </button>
                    )}
                  </header>
                  <div className="flex flex-1 flex-col gap-1.5">
                    {items.map(({ post, at }) => (
                      <PostChip key={post.id} post={post} at={at} />
                    ))}
                    {!past && items.length === 0 && (
                      <button
                        type="button"
                        onClick={() => createOn(day)}
                        tabIndex={-1}
                        aria-hidden
                        className="flex-1 rounded-2xl border border-dashed border-transparent text-xs text-faint opacity-0 transition hover:border-line group-hover/day:opacity-100"
                      >
                        Programmer ici
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[860px] overflow-hidden rounded-3xl border border-line bg-surface">
            <div className="grid grid-cols-7 border-b border-line">
              {days.slice(0, 7).map((d) => (
                <div key={d.getDay()} className="px-3 py-2 text-xs font-medium capitalize text-sub">
                  {WEEKDAY.format(d).replace(".", "")}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day, i) => {
                const k = dayKey(day);
                const items = byDay.get(k) ?? [];
                const outside = day.getMonth() !== anchor.getMonth();
                const isToday = k === dayKey(today);
                const past = day < today;
                return (
                  <div
                    key={k}
                    {...dropProps(day)}
                    className={cn(
                      "group/day flex min-h-[120px] flex-col gap-1 border-line p-1.5 transition",
                      i % 7 !== 6 && "border-r",
                      i < 35 && "border-b",
                      over === k && "bg-accent-soft",
                      outside && "bg-bg/60",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          "grid size-6 place-items-center rounded-full text-xs font-semibold tabular-nums",
                          isToday ? "bg-accent text-white" : outside || past ? "text-faint" : "text-fg",
                        )}
                      >
                        {day.getDate()}
                      </span>
                      {!past && (
                        <button
                          type="button"
                          onClick={() => createOn(day)}
                          aria-label={`Nouveau post le ${DAY_MONTH.format(day)}`}
                          className="grid size-6 place-items-center rounded-full text-sub opacity-0 transition hover:bg-muted focus-visible:opacity-100 group-hover/day:opacity-100"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      )}
                    </div>
                    {items.slice(0, 3).map(({ post, at }) => (
                      <PostChip key={post.id} post={post} at={at} compact />
                    ))}
                    {items.length > 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          setAnchor(day);
                          setView("week");
                        }}
                        className="rounded-full px-2 text-left text-xs font-medium text-sub hover:text-fg"
                      >
                        +{items.length - 3} autre{items.length - 3 > 1 ? "s" : ""}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PostChip({ post, at, compact }: { post: PostDTO; at: Date; compact?: boolean }) {
  const { channels, tags, openComposer } = useApp();
  const status = STATUS[post.status];
  const postTags = tags.filter((t) => post.tags.includes(t.id));
  const movable = MOVABLE.includes(post.status);
  const targets = post.targets.map((t) => channels.find((c) => c.id === t.channelId)).filter((c) => !!c);
  const label = post.settings.title || post.content || (post.media.length ? "Média" : "Sans texte");

  const common = {
    draggable: movable,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData(DND, post.id);
      e.dataTransfer.effectAllowed = "move";
    },
    onClick: () => openComposer({ post }),
    title: `${status.label} · ${fmtTime(at)}`,
  };

  if (compact) {
    return (
      <button
        type="button"
        {...common}
        className={cn(
          "flex h-6 w-full items-center gap-1.5 rounded-full px-2 text-left text-xs transition hover:brightness-95",
          status.bg,
          movable && "active:cursor-grabbing",
        )}
      >
        <span className={cn("size-1.5 shrink-0 rounded-full", status.dot)} />
        <span className="font-mono tabular-nums text-sub">{fmtTime(at)}</span>
        <span className="truncate">{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      {...common}
      className={cn(
        "flex w-full flex-col gap-1.5 rounded-2xl border bg-surface p-2.5 text-left shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition hover:-translate-y-px hover:shadow-card",
        post.status === "DRAFT" ? "border-dashed border-faint/60" : "border-line",
        movable && "active:cursor-grabbing",
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums">
          {fmtTime(at)}
          {post.repeatDays && <Repeat className="size-3 text-sub" aria-label="Post récurrent" />}
          {post.thread.length > 0 && <ListTree className="size-3 text-sub" aria-label="Fil" />}
        </span>
        <span className={cn("flex items-center gap-1 text-[11px] font-medium", status.text)}>
          <span className={cn("size-1.5 rounded-full", status.dot)} />
          {status.label}
        </span>
      </span>
      {post.media[0] && (
        <MediaThumb media={post.media[0]} className="h-20 w-full rounded-xl bg-muted object-cover" />
      )}
      <span className="line-clamp-3 break-words text-[13px] leading-snug">{label}</span>
      {postTags.length > 0 && (
        <span className="flex flex-wrap gap-1">
          {postTags.map((t) => (
            <span
              key={t.id}
              className="rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none"
              style={{ background: `color-mix(in srgb, ${t.color} 22%, transparent)` }}
            >
              {t.name}
            </span>
          ))}
        </span>
      )}
      {targets.length > 0 && (
        <span className="flex -space-x-1 pt-0.5">
          {targets.slice(0, 5).map((c) => (
            <ChannelAvatar key={c.id} channel={c} size={20} badge={false} className="rounded-full ring-2 ring-surface" />
          ))}
        </span>
      )}
    </button>
  );
}
