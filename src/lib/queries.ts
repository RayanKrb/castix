import { db } from "./db";
import { parseMedia } from "./media";
import {
  type ChannelDTO,
  type CustomerDTO,
  type FeedDTO,
  type WebhookDTO,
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
  return rows.map((c) => ({
    id: c.id,
    provider: c.provider,
    name: c.name,
    handle: c.handle,
    avatar: c.avatar,
    disabled: c.disabled,
    slots: parseList(c.slots),
    customerId: c.customerId,
    plugRepost: c.plugRepost,
    plugComment: c.plugComment,
    plugCommentText: c.plugCommentText,
  }));
}

export async function listPosts(): Promise<PostDTO[]> {
  const rows = await db.post.findMany({
    include: { targets: true, comments: { orderBy: { createdAt: "asc" } } },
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
    previewToken: p.previewToken,
    comments: p.comments.map((c) => ({
      id: c.id,
      author: c.author,
      content: c.content,
      createdAt: c.createdAt.toISOString(),
    })),
    targets: p.targets.map((t) => ({
      id: t.id,
      channelId: t.channelId,
      status: t.status as TargetDTO["status"],
      url: t.url,
      error: t.error,
      content: t.content,
      likes: t.likes,
      shares: t.shares,
      comments: t.comments,
      views: t.views,
      metricsAt: t.metricsAt?.toISOString() ?? null,
    })),
  }));
}

export async function listMedia(): Promise<MediaDTO[]> {
  const rows = await db.media.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
  return rows.map(({ id, name, mime, size }) => ({ id, name, mime, size }));
}

export async function listSignatures(): Promise<SignatureDTO[]> {
  const rows = await db.signature.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map(({ id, name, content, isDefault, kind }) => ({
    id,
    name,
    content,
    isDefault,
    kind: kind === "hashtags" ? ("hashtags" as const) : ("signature" as const),
  }));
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

export async function listCustomers(): Promise<CustomerDTO[]> {
  const rows = await db.customer.findMany({ orderBy: { name: "asc" } });
  return rows.map(({ id, name }) => ({ id, name }));
}

export async function listWebhooks(): Promise<WebhookDTO[]> {
  const rows = await db.webhook.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map(({ id, url }) => ({ id, url }));
}

export async function hasApiKey(): Promise<boolean> {
  return (await db.setting.count({ where: { key: "apiKeyHash" } })) > 0;
}

export async function listFeeds(): Promise<FeedDTO[]> {
  const rows = await db.feed.findMany({ orderBy: { createdAt: "asc" } });
  return rows.map((f) => ({
    id: f.id,
    url: f.url,
    title: f.title,
    channelIds: parseList(f.channelIds),
    error: f.error,
    checkedAt: f.checkedAt?.toISOString() ?? null,
  }));
}
