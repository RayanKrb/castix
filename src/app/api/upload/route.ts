import { NextResponse } from "next/server";
import { storeUpload } from "@/lib/upload";

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const result = await storeUpload(form?.get("file"));
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.media);
}
