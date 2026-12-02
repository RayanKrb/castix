import { readFile } from "node:fs/promises";
import { MEDIA_TYPES, isSafeMediaId, mediaPath } from "@/lib/media";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isSafeMediaId(id)) return new Response("Introuvable", { status: 404 });
  const ext = id.split(".").pop();
  const mime = Object.keys(MEDIA_TYPES).find((m) => MEDIA_TYPES[m] === ext) ?? "application/octet-stream";
  try {
    const body = await readFile(mediaPath(id));
    return new Response(new Uint8Array(body), {
      headers: { "content-type": mime, "cache-control": "private, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Introuvable", { status: 404 });
  }
}
