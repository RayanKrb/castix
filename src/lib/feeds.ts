import { db } from "./db";
import { parseList } from "./types";

export type FeedItem = { id: string; title: string; link: string };

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'" };
const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|apos|#39);/g, (m) => ENTITIES[m] ?? m)
    .trim();

/** Lecture minimale d'un flux RSS ou Atom : identifiant, titre et lien de chaque entrée. */
export function parseFeed(xml: string): { title: string; items: FeedItem[] } {
  const tag = (block: string, name: string) => decode(block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? "");
  const items = [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/g)].map(([block]) => {
    const link = tag(block, "link") || block.match(/<link[^>]*href="([^"]+)"/)?.[1] || "";
    return { id: tag(block, "guid") || tag(block, "id") || link, title: tag(block, "title"), link };
  });
  const head = xml.slice(0, xml.search(/<(item|entry)[\s>]/) >>> 0 || xml.length);
  return { title: tag(head, "title"), items: items.filter((i) => i.id && (i.title || i.link)) };
}

/** Refuse les adresses qui visent la machine elle-même ou le réseau local. */
export function isPublicUrl(raw: string): URL | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host === "[::1]" || /^(127|10|0)\./.test(host)) return null;
    if (/^192\.168\./.test(host) || /^169\.254\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) return null;
    return url;
  } catch {
    return null;
  }
}

export async function fetchFeed(url: string) {
  const res = await fetch(url, {
    headers: { accept: "application/rss+xml, application/atom+xml, application/xml, text/xml", "user-agent": "Castix-RSS" },
    signal: AbortSignal.timeout(15_000),
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseFeed((await res.text()).slice(0, 2_000_000));
}

/** Prochain créneau horaire du canal après maintenant, sinon dans une heure. */
function nextSlot(slots: string[]) {
  const now = new Date();
  for (let day = 0; day < 2; day++) {
    for (const slot of [...slots].sort()) {
      const [h, m] = slot.split(":").map(Number);
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, h, m);
      if (at.getTime() > now.getTime() + 60_000) return at;
    }
  }
  return new Date(now.getTime() + 3_600_000);
}

/** Crée un brouillon par nouvelle entrée de chaque flux (au plus 5 par passage et par flux). */
export async function pollFeeds() {
  const feeds = await db.feed.findMany({
    where: { OR: [{ checkedAt: null }, { checkedAt: { lt: new Date(Date.now() - 15 * 60_000) } }] },
  });
  for (const feed of feeds) {
    try {
      const { items } = await fetchFeed(feed.url);
      const seen = new Set(parseList(feed.seen));
      const fresh = items.filter((i) => !seen.has(i.id));
      const channels = await db.channel.findMany({ where: { id: { in: parseList(feed.channelIds) }, disabled: false } });

      // Premier passage : on mémorise l'existant sans rien créer, pour ne pas publier tout l'historique.
      if (feed.checkedAt && channels.length > 0) {
        for (const item of fresh.slice(0, 5).reverse()) {
          await db.post.create({
            data: {
              content: [item.title, item.link].filter(Boolean).join("\n\n"),
              status: "DRAFT",
              scheduledAt: nextSlot(parseList(channels[0].slots)),
              targets: { create: channels.map((c) => ({ channelId: c.id })) },
            },
          });
        }
      }
      const remembered = [...items.map((i) => i.id), ...seen].slice(0, 300);
      await db.feed.update({ where: { id: feed.id }, data: { seen: JSON.stringify(remembered), checkedAt: new Date(), error: null } });
    } catch (e) {
      const error = e instanceof Error ? e.message.slice(0, 200) : "Erreur de lecture";
      await db.feed.update({ where: { id: feed.id }, data: { checkedAt: new Date(), error } });
    }
  }
}
