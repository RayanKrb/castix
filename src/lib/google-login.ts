import { getClient } from "./apps";
import type { OAuthClient } from "./providers/types";

export const GOOGLE_COOKIE = "castix_google";

/**
 * Clés OAuth Google pour la connexion : GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET dans .env,
 * sinon celles déjà saisies pour YouTube (c'est le même type de client Google).
 */
export async function googleClient(): Promise<OAuthClient | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (clientId && clientSecret) return { clientId, clientSecret };
  return getClient("youtube");
}
