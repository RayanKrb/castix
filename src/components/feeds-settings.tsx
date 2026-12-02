"use client";

import { LoaderCircle, Plus, Rss, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addFeed, deleteFeed } from "@/lib/actions";
import type { FeedDTO } from "@/lib/types";
import { useApp } from "./app-context";
import { Button, ChannelAvatar, LocalTime, cn } from "./ui";

/** Flux RSS : chaque nouvel article devient un brouillon, prêt à relire et programmer. */
export function FeedsSettings({ feeds }: { feeds: FeedDTO[] }) {
  const { channels, report } = useApp();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const active = channels.filter((c) => !c.disabled);

  async function run(key: string, action: () => ReturnType<typeof deleteFeed>, after?: () => void) {
    setBusy(key);
    const ok = report(await action());
    setBusy(null);
    if (ok) {
      after?.();
      startTransition(() => router.refresh());
    }
  }

  return (
    <section id="rss" className="flex scroll-mt-8 flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Flux RSS</h2>
        <p className="text-sm text-sub">
          Branche ton blog ou ta chaîne : chaque nouvel article arrive en brouillon dans le calendrier, au prochain créneau
          du canal. Rien n'est publié sans que tu le valides.
        </p>
      </div>

      {feeds.length > 0 && (
        <ul className="flex flex-col gap-2">
          {feeds.map((f) => (
            <li key={f.id} className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-sub">
                <Rss className="size-[18px]" />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate font-semibold">{f.title}</p>
                <p className="truncate text-[13px] text-sub">{f.url}</p>
                {f.error ? (
                  <p className="pt-1 text-xs text-bad">Dernière lecture en échec : {f.error}</p>
                ) : (
                  f.checkedAt && (
                    <p className="pt-1 text-xs text-faint">
                      Lu <LocalTime iso={f.checkedAt} />
                    </p>
                  )
                )}
              </div>
              <span className="flex -space-x-1.5">
                {f.channelIds
                  .map((id) => channels.find((c) => c.id === id))
                  .filter((c) => !!c)
                  .slice(0, 5)
                  .map((c) => (
                    <ChannelAvatar key={c.id} channel={c} size={24} badge={false} className="rounded-full ring-2 ring-surface" />
                  ))}
              </span>
              <Button
                variant="danger"
                size="icon"
                className="size-8"
                aria-label={`Supprimer le flux ${f.title}`}
                disabled={busy !== null}
                onClick={() => run(`f-${f.id}`, () => deleteFeed(f.id))}
              >
                {busy === `f-${f.id}` ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {active.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line px-5 py-6 text-sm text-sub">
          Connecte d'abord un canal pour pouvoir y relier un flux.
        </p>
      ) : (
        <form
          className="flex flex-col gap-3 rounded-3xl border border-dashed border-line p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run("add", () => addFeed(url, selected), () => {
              setUrl("");
              setSelected([]);
            });
          }}
        >
          <input
            required
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://monblog.fr/feed.xml"
            aria-label="Adresse du flux RSS"
            className="h-10 rounded-full border border-line bg-bg px-4 text-sm outline-none transition placeholder:text-faint focus:border-faint"
          />
          <div className="flex flex-wrap gap-2">
            {active.map((c) => {
              const on = selected.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSelected((l) => (on ? l.filter((x) => x !== c.id) : [...l, c.id]))}
                  className={cn(
                    "flex items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-sm font-medium transition",
                    on ? "border-accent bg-accent-soft text-fg" : "border-line text-sub hover:text-fg",
                  )}
                >
                  <ChannelAvatar channel={c} size={26} />
                  <span className="max-w-[140px] truncate">{c.name}</span>
                </button>
              );
            })}
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" disabled={busy !== null}>
              {busy === "add" ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Ajouter le flux
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
