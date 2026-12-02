"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import type { ChannelDTO, PostDTO } from "@/lib/types";
import { ChannelAvatar, fmtTime } from "./ui";

/**
 * Vue Jour : une ligne par créneau horaire des canaux, plus une ligne par heure où un post existe déjà.
 * C'est un plan de la journée, pas 24 heures vides.
 */
export function DayView({
  day,
  items,
  channels,
  onCreate,
  renderPost,
}: {
  day: Date;
  items: { post: PostDTO; at: Date }[];
  channels: ChannelDTO[];
  onCreate: (date: Date) => void;
  renderPost: (post: PostDTO, at: Date) => React.ReactNode;
}) {
  const times = new Set<string>();
  for (const c of channels) for (const s of c.slots) times.add(s);
  for (const { at } of items) times.add(fmtTime(at));
  const rows = [...times].sort();
  const now = Date.now();

  if (rows.length === 0) {
    return (
      <div className="grid place-items-center gap-3 rounded-3xl border border-dashed border-line px-6 py-20 text-center">
        <p className="text-lg font-semibold">Rien de prévu ce jour-là</p>
        <p className="max-w-md text-sm text-sub">
          Ajoute des créneaux horaires à tes canaux pour voir ici le plan de la journée, ou programme directement un post.
        </p>
        <Link href="/channels" className="text-sm font-semibold text-accent hover:underline">
          Régler les créneaux dans Canaux
        </Link>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {rows.map((time) => {
        const [h, m] = time.split(":").map(Number);
        const date = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
        const posts = items.filter((x) => fmtTime(x.at) === time);
        const due = channels.filter((c) => c.slots.includes(time));
        const past = date.getTime() < now;
        return (
          <li key={time} className="flex gap-4 rounded-3xl border border-line bg-surface p-3">
            <span className="w-14 shrink-0 pt-2 text-right font-mono text-sm font-medium tabular-nums">{time}</span>
            <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {posts.map(({ post, at }) => (
                <div key={post.id}>{renderPost(post, at)}</div>
              ))}
              {posts.length === 0 && (
                <button
                  type="button"
                  disabled={past}
                  onClick={() => onCreate(date)}
                  className="flex min-h-[52px] items-center gap-2.5 rounded-2xl border border-dashed border-line px-3 text-left text-[13px] text-sub transition hover:border-faint hover:text-fg disabled:pointer-events-none disabled:opacity-50"
                >
                  <span className="flex -space-x-1.5">
                    {due.slice(0, 5).map((c) => (
                      <ChannelAvatar key={c.id} channel={c} size={22} badge={false} className="rounded-full ring-2 ring-surface" />
                    ))}
                  </span>
                  {past ? "Créneau passé" : "Créneau libre"}
                  {!past && <Plus className="ml-auto size-4" />}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
