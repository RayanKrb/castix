import { db } from "./db";
import { parseMedia } from "./media";
import {
  type ChannelDTO,
  type MediaDTO,
  type PostDTO,
  type PostStatus,
  type SetDTO,
  type SignatureDTO,
  type TagDTO,
  type TargetDTO,
  parseList,
  parseSettings,
} from "./types";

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
    thread: parseList(p.thread),
    tags: parseList(p.tags),
    repeatDays: p.repeatDays,
    targets: p.targets.map((t) => ({
      id: t.id,
      channelId: t.channelId,
      status: t.status as TargetDTO["status"],
      url: t.url,
      error: t.error,
      content: t.content,
    })),
  }));
}

export async function listMedia(): Promise<MediaDTO[]> {
  const rows = await db.media.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
  return rows.map(({ id, name, mime, size }) => ({ id, name, mime, size }));
}

export async function listSignatures(): Promise<SignatureDTO[]> {
  const rows = await db.signature.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map(({ id, name, content, isDefault }) => ({ id, name, content, isDefault }));
}

export async function listSets(): Promise<SetDTO[]> {
  const rows = await db.channelSet.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map((r) => {
    let channelIds: string[] = [];
    try {
      const parsed = JSON.parse(r.channelIds);
      if (Array.isArray(parsed)) channelIds = parsed.filter((x) => typeof x === "string");
    } catch {}
    return { id: r.id, name: r.name, channelIds };
  });
}

export async function listTags(): Promise<TagDTO[]> {
  const rows = await db.tag.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map(({ id, name, color }) => ({ id, name, color }));
}
