import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { MAX_MEDIA_BYTES, MEDIA_TYPES, UPLOAD_DIR } from "@/lib/media";
import type { MediaDTO } from "@/lib/types";

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });

  const ext = MEDIA_TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "Format non pris en charge (PNG, JPG, WebP ou GIF)." }, { status: 415 });
  if (file.size > MAX_MEDIA_BYTES) return NextResponse.json({ error: "Image trop lourde (8 Mo maximum)." }, { status: 413 });

  const id = `${randomUUID()}.${ext}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, id), Buffer.from(await file.arrayBuffer()));

  const media: MediaDTO = { id, name: file.name.slice(0, 120) || id, mime: file.type, size: file.size };
  return NextResponse.json(media);
}
