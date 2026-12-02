import { NextResponse } from "next/server";
import { requireApiKey } from "@/lib/api-auth";
import { listChannels } from "@/lib/queries";

/** Liste des canaux connectés (« integrations » dans l'API). */
export async function GET(req: Request) {
  const denied = await requireApiKey(req);
  if (denied) return denied;
  const channels = await listChannels();
  return NextResponse.json(
    channels.map((c) => ({
      id: c.id,
      name: c.name,
      identifier: c.provider,
      profile: c.handle,
      picture: c.avatar,
      disabled: c.disabled,
      timeSlots: c.slots,
    })),
  );
}
