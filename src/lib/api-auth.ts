import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "./db";

export const API_KEY_SETTING = "apiKeyHash";

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** Renvoie une réponse 401 si la clé d'API de la requête est absente ou fausse, sinon null. */
export async function requireApiKey(req: Request): Promise<NextResponse | null> {
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const stored = await db.setting.findUnique({ where: { key: API_KEY_SETTING } });
  const ok =
    !!given &&
    !!stored &&
    timingSafeEqual(Buffer.from(hashKey(given), "hex"), Buffer.from(stored.value, "hex"));
  return ok ? null : NextResponse.json({ error: "Clé d'API absente ou invalide." }, { status: 401 });
}
