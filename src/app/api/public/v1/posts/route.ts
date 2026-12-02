import { NextResponse } from "next/server";
import { savePost } from "@/lib/actions";
import { requireApiKey } from "@/lib/api-auth";
import { runAsApi } from "@/lib/auth";
import { db } from "@/lib/db";
import { listPosts } from "@/lib/queries";

/** Posts entre deux dates (paramètres `from` et `to`, ISO 8601). */
export async function GET(req: Request) {
  const denied = await requireApiKey(req);
  if (denied) return denied;
  const params = new URL(req.url).searchParams;
  const from = Date.parse(params.get("from") ?? "") || -Infinity;
  const to = Date.parse(params.get("to") ?? "") || Infinity;
  const posts = (await listPosts()).filter((p) => {
    const at = Date.parse(p.scheduledAt ?? p.publishedAt ?? "");
    return Number.isNaN(at) ? from === -Infinity && to === Infinity : at >= from && at <= to;
  });
  return NextResponse.json(posts);
}

/**
 * Crée un post.
 * Corps : { content, integrations: [id], type: "draft" | "schedule" | "now", date?, media?: [id], thread?: [texte], tags?: [id] }
 */
export async function POST(req: Request) {
  const denied = await requireApiKey(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Corps JSON attendu." }, { status: 400 });

  const mode = ["draft", "schedule", "now"].includes(body.type) ? body.type : "draft";
  const mediaIds: string[] = Array.isArray(body.media) ? body.media.filter((m: unknown) => typeof m === "string") : [];
  const media = await db.media.findMany({ where: { id: { in: mediaIds } } });
  if (media.length !== mediaIds.length) return NextResponse.json({ error: "Média inconnu." }, { status: 400 });

  const result = await runAsApi(() =>
    savePost({
    content: typeof body.content === "string" ? body.content : "",
    channelIds: Array.isArray(body.integrations) ? body.integrations : [],
    media: mediaIds.map((id) => media.find((m) => m.id === id)!),
    thread: Array.isArray(body.thread) ? body.thread : [],
    tags: Array.isArray(body.tags) ? body.tags : [],
    settings: typeof body.settings === "object" && body.settings ? body.settings : {},
    scheduledAt: typeof body.date === "string" ? body.date : null,
    mode,
    }),
  );
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 422 });
  return NextResponse.json({ id: result.id, message: result.notice ?? null, warning: !!result.warn }, { status: 201 });
}
