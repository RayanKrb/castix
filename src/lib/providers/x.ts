import { type OAuthClient, type Provider, ProviderError, bearer, expiry, fileBlob, http, isVideoFile, readJson, tokenPost } from "./types";

const API = "https://api.x.com/2";
const SCOPE = "tweet.read tweet.write users.read media.write offline.access";

const basic = (c: OAuthClient) => ({
  authorization: `Basic ${Buffer.from(`${c.clientId}:${c.clientSecret}`).toString("base64")}`,
});

function fail(data: { detail?: string; title?: string; errors?: { message?: string; detail?: string }[] }, status: number): never {
  const detail = data.detail ?? data.errors?.[0]?.message ?? data.errors?.[0]?.detail ?? data.title ?? status;
  throw new ProviderError(`X : ${detail}`);
}

export const x: Provider = {
  id: "x",

  oauth: {
    authUrl: ({ clientId, redirectUri, state, challenge }) =>
      "https://x.com/i/oauth2/authorize?" +
      new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: SCOPE,
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
      }),

    async exchange({ code, redirectUri, verifier, client }) {
      const t = await tokenPost(
        `${API}/oauth2/token`,
        { code, grant_type: "authorization_code", redirect_uri: redirectUri, code_verifier: verifier, client_id: client.clientId },
        basic(client),
      );
      const res = await http(`${API}/users/me?user.fields=profile_image_url`, { headers: bearer(t.access_token) });
      const data = await readJson(res);
      if (!res.ok) fail(data, res.status);
      return [
        {
          name: data.data.name,
          handle: `@${data.data.username}`,
          avatar: data.data.profile_image_url ?? null,
          credentials: {
            accessToken: t.access_token,
            refreshToken: t.refresh_token ?? "",
            expiresAt: expiry(t.expires_in),
            username: data.data.username,
          },
        },
      ];
    },

    async refresh(c, client) {
      if (!c.refreshToken) throw new ProviderError("Session X expirée : reconnecte le compte.");
      const t = await tokenPost(
        `${API}/oauth2/token`,
        { refresh_token: c.refreshToken, grant_type: "refresh_token", client_id: client.clientId },
        basic(client),
      );
      // X fait tourner le jeton de renouvellement : l'ancien n'est plus valable.
      return { ...c, accessToken: t.access_token, refreshToken: t.refresh_token ?? c.refreshToken, expiresAt: expiry(t.expires_in) };
    },
  },

  async publish(c, { text, media }) {
    if (media.some(isVideoFile)) throw new ProviderError("La vidéo sur X n'est pas encore prise en charge par Castix.");
    const ids: string[] = [];
    for (const file of media) {
      const form = new FormData();
      form.append("media", await fileBlob(file), file.name);
      form.append("media_category", "tweet_image");
      form.append("media_type", file.mime);
      const res = await http(`${API}/media/upload`, { method: "POST", headers: bearer(c.accessToken), body: form });
      const data = await readJson(res);
      if (!res.ok || !data.data?.id) fail(data, res.status);
      ids.push(data.data.id);
    }

    const res = await http(`${API}/tweets`, {
      method: "POST",
      headers: { ...bearer(c.accessToken), "content-type": "application/json" },
      body: JSON.stringify({ text, ...(ids.length ? { media: { media_ids: ids } } : {}) }),
    });
    const data = await readJson(res);
    if (!res.ok || !data.data?.id) fail(data, res.status);
    return { url: `https://x.com/${c.username}/status/${data.data.id}`, ref: data.data.id };
  },

  async reply(c, ref, text) {
    const res = await http(`${API}/tweets`, {
      method: "POST",
      headers: { ...bearer(c.accessToken), "content-type": "application/json" },
      body: JSON.stringify({ text, reply: { in_reply_to_tweet_id: ref } }),
    });
    const data = await readJson(res);
    if (!res.ok || !data.data?.id) fail(data, res.status);
    return data.data.id;
  },
};
