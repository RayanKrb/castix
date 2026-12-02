import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { isSafeMediaId, mediaPath, mimeOf } from "@/lib/media";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isSafeMediaId(id)) return new Response("Introuvable", { status: 404 });

  const file = mediaPath(id);
  const size = await stat(file).then(
    (s) => s.size,
    () => -1,
  );
  if (size < 0) return new Response("Introuvable", { status: 404 });

  const headers: Record<string, string> = {
    "content-type": mimeOf(id),
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=31536000, immutable",
  };

  // Lecture partielle : indispensable pour avancer dans une vidéo.
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2]) && size > 0) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    }
    const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(body, {
      status: 206,
      headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
    });
  }

  const body = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(body, { headers: { ...headers, "content-length": String(size) } });
}
