import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type { ReadableStream as WebStream } from "node:stream/web";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MEDIA_TYPES, UPLOAD_DIR } from "@/lib/media";
import type { MediaDTO } from "@/lib/types";

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });

  const ext = MEDIA_TYPES[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "Format non pris en charge (images PNG, JPG, WebP, GIF ; vidéos MP4, MOV, WebM)." },
      { status: 415 },
    );
  }
  const video = file.type.startsWith("video/");
  if (file.size > (video ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) {
    return NextResponse.json(
      { error: video ? "Vidéo trop lourde (512 Mo maximum)." : "Image trop lourde (8 Mo maximum)." },
      { status: 413 },
    );
  }

  const id = `${randomUUID()}.${ext}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  // En flux : une vidéo de plusieurs centaines de Mo ne doit pas passer en mémoire.
  await writeFile(path.join(UPLOAD_DIR, id), Readable.fromWeb(file.stream() as WebStream));

  const media: MediaDTO = { id, name: file.name.slice(0, 120) || id, mime: file.type, size: file.size };
  await db.media.create({ data: media });
  return NextResponse.json(media);
}
