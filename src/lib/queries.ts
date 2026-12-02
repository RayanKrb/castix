import { db } from "./db";
import { parseMedia } from "./media";
import { type ChannelDTO, type PostDTO, type PostStatus, type TargetDTO, parseSettings } from "./types";

export async function listChannels(): Promise<ChannelDTO[]> {
  const rows = await db.channel.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map(({ id, provider, name, handle, avatar }) => ({ id, provider, name, handle, avatar }));
}

export async function listPosts(): Promise<PostDTO[]> {
  const rows = await db.post.findMany({
    include: { targets: true },
    orderBy: [{ scheduledAt: "desc" }, { createdAt: "desc" }],
    take: 1000,
  });
  return rows.map((p) => ({
    id: p.id,
    content: p.content,
    status: p.status as PostStatus,
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    media: parseMedia(p.media),
    settings: parseSettings(p.settings),
    targets: p.targets.map((t) => ({
      id: t.id,
      channelId: t.channelId,
      status: t.status as TargetDTO["status"],
      url: t.url,
      error: t.error,
    })),
  }));
}
