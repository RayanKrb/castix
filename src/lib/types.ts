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
};

export type PostStatus = "DRAFT" | "SCHEDULED" | "PUBLISHING" | "PUBLISHED" | "PARTIAL" | "FAILED";

export type PostDTO = {
  id: string;
  content: string;
  status: PostStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
  media: MediaDTO[];
  targets: TargetDTO[];
};

export type ActionResult = { ok: true } | { ok: false; error: string };
