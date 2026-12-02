import { seal } from "./crypto";
import { db } from "./db";
import type { ConnectResult } from "./providers/types";

/** Crée le canal, ou met à jour ses identifiants s'il est déjà connecté. */
export async function upsertChannel(provider: string, account: ConnectResult) {
  const data = {
    provider,
    name: account.name,
    handle: account.handle,
    avatar: account.avatar ?? null,
    credentials: seal(account.credentials),
  };
  const existing = await db.channel.findFirst({ where: { provider, handle: account.handle, name: account.name } });
  if (existing) await db.channel.update({ where: { id: existing.id }, data });
  else await db.channel.create({ data });
}
