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
  targets: TargetDTO[];
};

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
