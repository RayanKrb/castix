import { NextResponse } from "next/server";
import { deletePost } from "@/lib/actions";
import { requireApiKey } from "@/lib/api-auth";
import { runAsApi } from "@/lib/auth";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireApiKey(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const result = await runAsApi(() => deletePost(id));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 409 });
  return NextResponse.json({ ok: true });
}
