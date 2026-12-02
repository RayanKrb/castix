import { openAsBlob } from "node:fs";
import type { Visibility } from "../types";

export type Credentials = Record<string, string>;

export type MediaFile = {
  path: string;
  name: string;
  mime: string;
  size: number;
  /** Adresse publique du fichier, si APP_URL pointe vers un serveur joignable depuis Internet. */
  url?: string;
};

export type PublishInput = { text: string; media: MediaFile[]; title?: string; visibility?: Visibility };

export type ConnectResult = {
  name: string;
  handle: string;
  avatar?: string | null;
  /** Identifiants à stocker (chiffrés). */
  credentials: Credentials;
};

export type Metrics = { likes: number; shares: number; comments: number; views?: number };

export type OAuthClient = { clientId: string; clientSecret: string };

export interface OAuthSpec {
  authUrl(p: { clientId: string; redirectUri: string; state: string; challenge: string }): string;
  /** Échange le code contre des jetons ; peut renvoyer plusieurs comptes (ex. pages Facebook). */
  exchange(p: { code: string; redirectUri: string; verifier: string; client: OAuthClient }): Promise<ConnectResult[]>;
  /** Renouvelle un jeton expiré (credentials.expiresAt, en millisecondes). */
  refresh?(credentials: Credentials, client: OAuthClient): Promise<Credentials>;
}

export interface Provider {
  id: string;
  /** Connexion par identifiants saisis à la main. */
  connect?(input: Credentials): Promise<ConnectResult>;
  /** Connexion par autorisation OAuth. */
  oauth?: OAuthSpec;
  /** `ref` identifie le post créé, pour pouvoir lui répondre (voir `reply`). */
  publish(credentials: Credentials, input: PublishInput): Promise<{ url?: string; ref?: string }>;
  /** Publie la partie suivante d'un fil (réponse ou commentaire) ; renvoie la référence à laquelle répondre ensuite. */
  reply?(credentials: Credentials, ref: string, text: string): Promise<string>;
  /** Engagement actuel du post. */
  metrics?(credentials: Credentials, ref: string): Promise<Metrics>;
  /** Republie le post sur le même compte (repost, boost). */
  repost?(credentials: Credentials, ref: string): Promise<void>;
}

/** Erreur dont le message peut être montré tel quel à l'utilisateur. */
export class ProviderError extends Error {}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function readJson(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text.slice(0, 300) };
  }
}

export async function http(url: string, init?: RequestInit, timeoutMs = 30_000): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    let host = "le serveur";
    try {
      host = new URL(url).host;
    } catch {}
    throw new ProviderError(`Impossible de joindre ${host}. Vérifie ta connexion et l'adresse.`);
  }
}

/** Envoi long (vidéo) : 30 minutes de marge. */
export const UPLOAD_TIMEOUT = 30 * 60_000;

export const isVideoFile = (f: MediaFile) => f.mime.startsWith("video/");

/** Blob adossé au fichier : fetch le lit en flux, sans tout charger en mémoire. */
export const fileBlob = (f: MediaFile) => openAsBlob(f.path, { type: f.mime });

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

/** Date d'expiration (ms, sous forme de texte) à partir d'une durée en secondes. */
export const expiry = (seconds?: number) => (seconds ? String(Date.now() + seconds * 1000) : "");

/** Appel d'un point de terminaison de jetons OAuth (corps en formulaire). */
export async function tokenPost(url: string, params: Record<string, string>, headers: Record<string, string> = {}) {
  const res = await http(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json", ...headers },
    body: new URLSearchParams(params),
  });
  const data = await readJson(res);
  if (!res.ok || data.error) {
    const detail = data.error_description ?? data.error?.message ?? data.error ?? res.status;
    throw new ProviderError(`Autorisation refusée : ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
  }
  return data;
}
