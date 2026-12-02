import { NextResponse } from "next/server";
import { deny } from "@/lib/auth";
import { storeUpload } from "@/lib/upload";

export async function POST(req: Request) {
  const denied = await deny("MEMBER");
  if (denied) return NextResponse.json({ error: denied.error }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const result = await storeUpload(form?.get("file"));
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.media);
}
