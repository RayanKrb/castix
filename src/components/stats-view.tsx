"use client";

import { ExternalLink } from "lucide-react";
import { useMemo, useState } from "react";
import { providerMeta } from "@/lib/providers/meta";
import type { PostDTO } from "@/lib/types";
import { useApp } from "./app-context";
import { ChannelAvatar, cn, useMounted } from "./ui";

const DAY = 86_400_000;
const NUM = new Intl.NumberFormat("fr-FR");
const SHORT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const FULL = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });

type Bar = { key: string; value: number; tip: string; tick?: string };

/** Histogramme à une seule série : barres fines, extrémité arrondie, valeur au survol, tableau en repli. */
function Bars({ data, label, unit }: { data: Bar[]; label: string; unit: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const active = hover !== null ? data[hover] : null;

  return (
    <figure className="flex flex-col gap-2">
      <div className="flex h-6 items-center justify-between text-xs text-sub">
        <span>{active ? active.tip : `Maximum : ${NUM.format(max)} ${unit}`}</span>
      </div>
      <div
        role="img"
        aria-label={label}
        className="relative flex h-40 items-end gap-[2px] border-b border-line"
        onMouseLeave={() => setHover(null)}
      >
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line" />
        {data.map((d, i) => (
          // La zone de survol fait toute la hauteur : plus facile à viser qu'une barre fine.
          <div key={d.key} className="flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)}>
            <div
              className={cn("w-full rounded-t-[4px] bg-accent transition-opacity", hover !== null && hover !== i && "opacity-40")}
              style={{ height: d.value ? `max(3px, ${(d.value / max) * 100}%)` : 0 }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className="flex gap-[2px] text-[11px] text-faint">
        {data.map((d) => (
          <span key={d.key} className="flex-1 overflow-visible whitespace-nowrap text-center">
            {d.tick ?? ""}
          </span>
        ))}
      </div>
      <details className="text-xs text-sub">
        <summary className="cursor-pointer select-none hover:text-fg">Voir les données en tableau</summary>
        <table className="mt-2 w-full max-w-xs">
          <tbody>
            {data
              .filter((d) => d.value > 0)
              .map((d) => (
                <tr key={d.key} className="border-b border-line">
                  <td className="py-1">{d.tip.split(" : ")[0]}</td>
                  <td className="py-1 text-right font-mono tabular-nums text-fg">{NUM.format(d.value)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-3xl border border-line bg-surface p-5">
      <p className="text-[13px] text-sub">{label}</p>
      <p className="text-[32px] font-semibold leading-none tracking-tight tabular-nums">{value}</p>
      {note && <p className="text-xs text-faint">{note}</p>}
    </div>
  );
}

export function StatsView({ posts }: { posts: PostDTO[] }) {
  const { channels } = useApp();
  const mounted = useMounted();

  const stats = useMemo(() => {
    const now = Date.now();
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const from = start.getTime() - 29 * DAY;

    const days = new Map<number, number>();
    const hours = Array.from({ length: 24 }, () => 0);
    const perChannel = new Map<string, { ok: number; ko: number; likes: number; shares: number; comments: number; views: number; measured: boolean }>();
    let published = 0;
    let failed = 0;
    let interactions = 0;
    let measuredPosts = 0;
    const ranked: { post: PostDTO; score: number; url: string | null }[] = [];

    for (const post of posts) {
      let score = 0;
      let url: string | null = null;
      for (const t of post.targets) {
        const row = perChannel.get(t.channelId) ?? { ok: 0, ko: 0, likes: 0, shares: 0, comments: 0, views: 0, measured: false };
        if (t.status === "PUBLISHED") {
          row.ok++;
          published++;
          row.likes += t.likes;
          row.shares += t.shares;
          row.comments += t.comments;
          row.views += t.views;
          if (t.metricsAt) row.measured = true;
          score += t.likes + t.shares + t.comments;
          url ??= t.url;
        } else if (t.status === "FAILED") {
          row.ko++;
          failed++;
        }
        perChannel.set(t.channelId, row);
      }
      interactions += score;
      if (post.targets.some((t) => t.metricsAt)) measuredPosts++;
      if (score > 0) ranked.push({ post, score, url });

      if (post.publishedAt) {
        const at = new Date(post.publishedAt);
        hours[at.getHours()]++;
        const day = new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
        if (day >= from) days.set(day, (days.get(day) ?? 0) + 1);
      }
    }

    const daily: Bar[] = Array.from({ length: 30 }, (_, i) => {
      const day = from + i * DAY;
      const value = days.get(day) ?? 0;
      const date = new Date(day);
      return {
        key: String(day),
        value,
        tip: `${FULL.format(date)} : ${value} post${value > 1 ? "s" : ""}`,
        tick: i % 7 === 1 ? SHORT.format(date) : undefined,
      };
    });
    const hourly: Bar[] = hours.map((value, h) => ({
      key: String(h),
      value,
      tip: `${String(h).padStart(2, "0")} h : ${value} post${value > 1 ? "s" : ""}`,
      tick: h % 3 === 0 ? `${h} h` : undefined,
    }));

    return {
      daily,
      hourly,
      perChannel,
      published30: daily.reduce((n, d) => n + d.value, 0),
      upcoming: posts.filter((p) => p.status === "SCHEDULED" && p.scheduledAt && Date.parse(p.scheduledAt) > now).length,
      success: published + failed > 0 ? Math.round((published / (published + failed)) * 100) : null,
      interactions,
      measuredPosts,
      top: ranked.sort((a, b) => b.score - a.score).slice(0, 5),
    };
  }, [posts]);

  if (!mounted) return <div className="mx-auto h-[60vh] max-w-[1100px] animate-pulse rounded-3xl bg-muted/60" />;

  const rows = channels.map((c) => ({ channel: c, ...(stats.perChannel.get(c.id) ?? { ok: 0, ko: 0, likes: 0, shares: 0, comments: 0, views: 0, measured: false }) }));
  const cell = (measured: boolean, n: number) => (measured ? NUM.format(n) : "—");

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Statistiques</h1>
        <p className="text-sm text-sub">Ton rythme de publication et l'engagement relevé sur tes réseaux.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Posts publiés" value={NUM.format(stats.published30)} note="sur les 30 derniers jours" />
        <Tile label="Programmés" value={NUM.format(stats.upcoming)} note="à venir" />
        <Tile
          label="Taux de réussite"
          value={stats.success === null ? "—" : `${stats.success} %`}
          note="des envois vers un canal"
        />
        <Tile
          label="Interactions"
          value={stats.measuredPosts ? NUM.format(stats.interactions) : "—"}
          note={stats.measuredPosts ? "likes, partages et commentaires" : "aucun post mesuré pour l'instant"}
        />
      </div>

      <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
        <h2 className="font-semibold">Posts publiés par jour</h2>
        <Bars data={stats.daily} label="Nombre de posts publiés par jour sur les 30 derniers jours" unit="posts en un jour" />
      </section>

      <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
        <div>
          <h2 className="font-semibold">Par canal</h2>
          <p className="text-[13px] text-sub">
            L'engagement est relevé sur Bluesky, Mastodon et YouTube, toutes les 30 minutes pendant deux semaines. Un tiret
            signifie que le réseau n'est pas encore mesuré.
          </p>
        </div>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-sub">Connecte un canal pour voir ses chiffres.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-medium text-sub">
                  <th className="py-2 font-medium">Canal</th>
                  {["Publiés", "Échecs", "Likes", "Partages", "Commentaires", "Vues"].map((h) => (
                    <th key={h} className="py-2 text-right font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.channel.id} className="border-b border-line last:border-0">
                    <td className="py-2.5">
                      <span className="flex items-center gap-2.5">
                        <ChannelAvatar channel={r.channel} size={28} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{r.channel.name}</span>
                          <span className="block text-xs text-sub">{providerMeta(r.channel.provider).name}</span>
                        </span>
                      </span>
                    </td>
                    <td className="text-right font-mono tabular-nums">{NUM.format(r.ok)}</td>
                    <td className={cn("text-right font-mono tabular-nums", r.ko > 0 && "text-bad")}>{NUM.format(r.ko)}</td>
                    <td className="text-right font-mono tabular-nums">{cell(r.measured, r.likes)}</td>
                    <td className="text-right font-mono tabular-nums">{cell(r.measured, r.shares)}</td>
                    <td className="text-right font-mono tabular-nums">{cell(r.measured, r.comments)}</td>
                    <td className="text-right font-mono tabular-nums">{cell(r.measured && r.views > 0, r.views)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
          <div>
            <h2 className="font-semibold">Tes heures de publication</h2>
            <p className="text-[13px] text-sub">À quelle heure partent tes posts, tous canaux confondus.</p>
          </div>
          <Bars data={stats.hourly} label="Nombre de posts publiés selon l'heure de la journée" unit="posts sur une même heure" />
        </section>

        <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
          <div>
            <h2 className="font-semibold">Posts les plus engageants</h2>
            <p className="text-[13px] text-sub">Classés par likes, partages et commentaires cumulés.</p>
          </div>
          {stats.top.length === 0 ? (
            <p className="py-10 text-center text-sm text-sub">
              Rien à classer pour l'instant : les chiffres arrivent après tes premières publications mesurées.
            </p>
          ) : (
            <ol className="flex flex-col gap-2">
              {stats.top.map(({ post, score, url }, i) => (
                <li key={post.id} className="flex items-start gap-3 rounded-2xl bg-muted/50 p-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface font-mono text-xs text-sub">{i + 1}</span>
                  <p className="line-clamp-2 min-w-0 flex-1 text-sm">{post.settings.title || post.content || "Sans texte"}</p>
                  <span className="shrink-0 font-mono text-sm font-medium tabular-nums">{NUM.format(score)}</span>
                  {url && (
                    <a href={url} target="_blank" rel="noreferrer" aria-label="Voir le post" className="shrink-0 pt-0.5 text-sub hover:text-fg">
                      <ExternalLink className="size-4" />
                    </a>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
