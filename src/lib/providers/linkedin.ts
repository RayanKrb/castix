import { type Credentials, type MediaFile, type Provider, ProviderError, UPLOAD_TIMEOUT, bearer, expiry, fileBlob, http, isVideoFile, readJson, tokenPost } from "./types";

const TOKEN = "https://www.linkedin.com/oauth/v2/accessToken";
const API = "https://api.linkedin.com/v2";

const headers = (c: Credentials) => ({
  ...bearer(c.accessToken),
  "content-type": "application/json",
  "x-restli-protocol-version": "2.0.0",
});

/** Déclare un média, l'envoie, et renvoie son identifiant LinkedIn (urn:li:digitalmediaAsset:…). */
async function upload(c: Credentials, file: MediaFile): Promise<string> {
  const recipe = isVideoFile(file) ? "feedshare-video" : "feedshare-image";
  const res = await http(`${API}/assets?action=registerUpload`, {
    method: "POST",
    headers: headers(c),
    body: JSON.stringify({
      registerUploadRequest: {
        recipes: [`urn:li:digitalmediaRecipe:${recipe}`],
        owner: c.author,
        serviceRelationships: [{ relationshipType: "OWNER", identifier: "urn:li:userGeneratedContent" }],
      },
    }),
  });
  const data = await readJson(res);
  const target = data.value?.uploadMechanism?.["com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"]?.uploadUrl;
  if (!res.ok || !target) throw new ProviderError(`LinkedIn a refusé « ${file.name} » : ${data.message ?? res.status}`);

  const put = await http(
    target,
    { method: "PUT", headers: { ...bearer(c.accessToken), "content-type": file.mime }, body: await fileBlob(file) },
    UPLOAD_TIMEOUT,
  );
  if (!put.ok) throw new ProviderError(`LinkedIn n'a pas reçu « ${file.name} » (${put.status}).`);
  return data.value.asset;
}

export const linkedin: Provider = {
  id: "linkedin",

  oauth: {
    authUrl: ({ clientId, redirectUri, state }) =>
      "https://www.linkedin.com/oauth/v2/authorization?" +
      new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: redirectUri,
        state,
        scope: "openid profile w_member_social",
      }),

    async exchange({ code, redirectUri, client }) {
      const t = await tokenPost(TOKEN, {
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: client.clientId,
        client_secret: client.clientSecret,
      });
      const res = await http(`${API}/userinfo`, { headers: bearer(t.access_token) });
      const me = await readJson(res);
      if (!res.ok) throw new ProviderError(`LinkedIn : ${me.message ?? res.status}`);
      return [
        {
          name: me.name,
          handle: "Profil LinkedIn",
          avatar: me.picture ?? null,
          credentials: {
            accessToken: t.access_token,
            refreshToken: t.refresh_token ?? "",
            expiresAt: expiry(t.expires_in),
            author: `urn:li:person:${me.sub}`,
          },
        },
      ];
    },

    async refresh(c, client) {
      // LinkedIn ne fournit un jeton de renouvellement qu'à certaines applications ; sinon il faut se reconnecter (60 jours).
      if (!c.refreshToken) throw new ProviderError("Session LinkedIn expirée : reconnecte le compte.");
      const t = await tokenPost(TOKEN, {
        grant_type: "refresh_token",
        refresh_token: c.refreshToken,
        client_id: client.clientId,
        client_secret: client.clientSecret,
      });
      return { ...c, accessToken: t.access_token, refreshToken: t.refresh_token ?? c.refreshToken, expiresAt: expiry(t.expires_in) };
    },
  },

  async publish(c, { text, media }) {
    const assets: string[] = [];
    for (const file of media) assets.push(await upload(c, file));

    const res = await http(`${API}/ugcPosts`, {
      method: "POST",
      headers: headers(c),
      body: JSON.stringify({
        author: c.author,
        lifecycleState: "PUBLISHED",
        specificContent: {
          "com.linkedin.ugc.ShareContent": {
            shareCommentary: { text },
            shareMediaCategory: assets.length === 0 ? "NONE" : media.some(isVideoFile) ? "VIDEO" : "IMAGE",
            media: assets.map((asset) => ({ status: "READY", media: asset })),
          },
        },
        visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
      }),
    });
    const data = await readJson(res);
    if (!res.ok) throw new ProviderError(`LinkedIn : ${data.message ?? res.status}`);
    const urn = res.headers.get("x-restli-id") ?? data.id;
    return { url: urn ? `https://www.linkedin.com/feed/update/${urn}` : undefined, ref: urn ?? undefined };
  },

  // LinkedIn n'a pas de fil : la suite est publiée en commentaires sous le post.
  async reply(c, ref, text) {
    const res = await http(`${API}/socialActions/${encodeURIComponent(ref)}/comments`, {
      method: "POST",
      headers: headers(c),
      body: JSON.stringify({ actor: c.author, message: { text } }),
    });
    if (!res.ok) {
      const data = await readJson(res);
      throw new ProviderError(`LinkedIn : ${data.message ?? res.status}`);
    }
    return ref;
  },
};
