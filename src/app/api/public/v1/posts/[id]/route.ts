import { NextResponse } from "next/server";
import { deletePost } from "@/lib/actions";
import { requireApiKey } from "@/lib/api-auth";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireApiKey(req);
  if (denied) return denied;
  const result = await deletePost((await ctx.params).id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 409 });
  return NextResponse.json({ ok: true });
}
