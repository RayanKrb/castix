import { seal, unseal } from "./crypto";
import { db } from "./db";
import { PROVIDERS, appKeyOf } from "./providers/meta";
import type { OAuthClient } from "./providers/types";

/** Clés de l'application développeur d'un réseau : celles saisies dans Castix, sinon les variables d'environnement. */
export async function getClient(provider: string): Promise<OAuthClient | null> {
  const key = appKeyOf(provider);
  const row = await db.providerApp.findUnique({ where: { provider: key } });
  if (row) return unseal<OAuthClient>(row.credentials);
  const prefix = key.toUpperCase();
  const clientId = process.env[`${prefix}_CLIENT_ID`];
  const clientSecret = process.env[`${prefix}_CLIENT_SECRET`];
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export async function saveClient(provider: string, client: OAuthClient) {
  const key = appKeyOf(provider);
  const credentials = seal(client);
  await db.providerApp.upsert({ where: { provider: key }, create: { provider: key, credentials }, update: { credentials } });
}

/** Identifiants des réseaux OAuth dont les clés sont renseignées. */
export async function listConfigured(): Promise<string[]> {
  const out: string[] = [];
  for (const p of PROVIDERS) if (p.oauth && (await getClient(p.id))) out.push(p.id);
  return out;
}

/** Adresse de base de Castix vue de l'extérieur (APP_URL), sinon celle de la requête. */
export function appOrigin(req: Request) {
  return (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, "");
}

/** APP_URL si elle désigne un serveur joignable depuis Internet, sinon null. */
export function publicOrigin(): string | null {
  const url = process.env.APP_URL?.replace(/\/$/, "");
  if (!url || !url.startsWith("https://")) return null;
  return /\/\/(localhost|127\.|\[::1\])/.test(url) ? null : url;
}

/**
 * Adresse de retour OAuth d'un réseau. Par défaut /api/oauth/<réseau>/callback ; OAUTH_CALLBACK_PATH permet
 * de reprendre un chemin déjà déclaré chez les réseaux (ex. « /integrations/social/{provider} »).
 */
export function callbackUrl(origin: string, provider: string) {
  const path = process.env.OAUTH_CALLBACK_PATH || "/api/oauth/{provider}/callback";
  return origin + path.replace("{provider}", provider);
}
