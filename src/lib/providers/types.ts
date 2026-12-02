export type Credentials = Record<string, string>;

export type MediaFile = { path: string; name: string; mime: string };

export type PublishInput = { text: string; media: MediaFile[] };

export type ConnectResult = {
  name: string;
  handle: string;
  avatar?: string | null;
  /** Identifiants à stocker (chiffrés). */
  credentials: Credentials;
};

export interface Provider {
  id: string;
  connect(input: Credentials): Promise<ConnectResult>;
  publish(credentials: Credentials, input: PublishInput): Promise<{ url?: string }>;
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

export async function http(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
  } catch {
    let host = "le serveur";
    try {
      host = new URL(url).host;
    } catch {}
    throw new ProviderError(`Impossible de joindre ${host}. Vérifie ta connexion et l'adresse.`);
  }
}
