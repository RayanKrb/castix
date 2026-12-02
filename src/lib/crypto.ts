import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function key(): Buffer {
  const secret = process.env.CASTIX_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("CASTIX_SECRET manquant ou trop court dans .env (voir .env.example).");
  }
  return createHash("sha256").update(secret).digest();
}

/** Chiffre un objet en AES-256-GCM → base64(iv | tag | données). */
export function seal(value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

export function unseal<T>(sealed: string): T {
  const raw = Buffer.from(sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  const data = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
  return JSON.parse(data.toString("utf8")) as T;
}
