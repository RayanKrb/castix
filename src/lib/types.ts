export type MediaDTO = { id: string; name: string; mime: string; size: number };

export type ChannelDTO = {
  id: string;
  provider: string;
  name: string;
  handle: string;
  avatar: string | null;
};

export type TargetDTO = {
  id: string;
  channelId: string;
  status: "PENDING" | "PUBLISHED" | "FAILED";
  url: string | null;
  error: string | null;
  /** Texte propre à ce canal, sinon null (texte global). */
  content: string | null;
};

export type SignatureDTO = { id: string; name: string; content: string; isDefault: boolean };

export type SetDTO = { id: string; name: string; channelIds: string[] };

export type PostStatus = "DRAFT" | "SCHEDULED" | "PUBLISHING" | "PUBLISHED" | "PARTIAL" | "FAILED";

export type Visibility = "public" | "unlisted" | "private";

/** Options propres à certains réseaux (titre YouTube, visibilité YouTube/TikTok). */
export type PostSettings = { title?: string; visibility?: Visibility };

export type PostDTO = {
  id: string;
  content: string;
  status: PostStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
  media: MediaDTO[];
  settings: PostSettings;
  /** Parties suivantes du fil (réponses ou commentaires selon le réseau). */
  thread: string[];
  /** Identifiants de tags. */
  tags: string[];
  /** Post récurrent : intervalle en jours, sinon null. */
  repeatDays: number | null;
  targets: TargetDTO[];
};

export type TagDTO = { id: string; name: string; color: string };

export const REPEAT_OPTIONS: { days: number; label: string }[] = [
  { days: 1, label: "Tous les jours" },
  { days: 2, label: "Tous les 2 jours" },
  { days: 7, label: "Chaque semaine" },
  { days: 14, label: "Toutes les 2 semaines" },
  { days: 30, label: "Tous les 30 jours" },
];

export function parseList(json: string): string[] {
  try {
    const list = JSON.parse(json);
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function parseSettings(json: string): PostSettings {
  try {
    const s = JSON.parse(json);
    return {
      title: typeof s?.title === "string" ? s.title.slice(0, 100) : undefined,
      visibility: ["public", "unlisted", "private"].includes(s?.visibility) ? s.visibility : undefined,
    };
  } catch {
    return {};
  }
}
