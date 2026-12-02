import { NextResponse } from "next/server";
import { requireApiKey } from "@/lib/api-auth";
import { storeUpload } from "@/lib/upload";

/** Envoie un média (champ multipart `file`) ; renvoie son identifiant à passer dans `media` d'un post. */
export async function POST(req: Request) {
  const denied = await requireApiKey(req);
  if (denied) return denied;
  const form = await req.formData().catch(() => null);
  const result = await storeUpload(form?.get("file"));
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.media, { status: 201 });
}
