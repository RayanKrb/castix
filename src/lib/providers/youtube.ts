import { type Provider, ProviderError, UPLOAD_TIMEOUT, bearer, expiry, fileBlob, http, isVideoFile, readJson, tokenPost } from "./types";

const TOKEN = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly";

export const youtube: Provider = {
  id: "youtube",

  oauth: {
    authUrl: ({ clientId, redirectUri, state }) =>
      "https://accounts.google.com/o/oauth2/v2/auth?" +
      new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: SCOPE,
        access_type: "offline",
        prompt: "consent",
        state,
      }),

    async exchange({ code, redirectUri, client }) {
      const t = await tokenPost(TOKEN, {
        code,
        client_id: client.clientId,
        client_secret: client.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      });
      const res = await http("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
        headers: bearer(t.access_token),
      });
      const data = await readJson(res);
      if (!res.ok) throw new ProviderError(`YouTube : ${data.error?.message ?? res.status}`);
      const channel = data.items?.[0];
      if (!channel) throw new ProviderError("Ce compte Google n'a pas de chaîne YouTube.");
      return [
        {
          name: channel.snippet.title,
          handle: channel.snippet.customUrl ?? channel.id,
          avatar: channel.snippet.thumbnails?.default?.url ?? null,
          credentials: {
            accessToken: t.access_token,
            refreshToken: t.refresh_token ?? "",
            expiresAt: expiry(t.expires_in),
            channelId: channel.id,
          },
        },
      ];
    },

    async refresh(c, client) {
      if (!c.refreshToken) throw new ProviderError("Session YouTube expirée : reconnecte la chaîne.");
      const t = await tokenPost(TOKEN, {
        refresh_token: c.refreshToken,
        client_id: client.clientId,
        client_secret: client.clientSecret,
        grant_type: "refresh_token",
      });
      return { ...c, accessToken: t.access_token, expiresAt: expiry(t.expires_in) };
    },
  },

  async publish(c, { text, media, title, visibility }) {
    const video = media.find(isVideoFile);
    if (!video) throw new ProviderError("YouTube demande une vidéo.");
    const name = (title || text.split("\n")[0] || video.name).trim().slice(0, 100);

    // Envoi « resumable » : on déclare la vidéo, YouTube renvoie l'adresse où déposer le fichier.
    const init = await http(
      "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
      {
        method: "POST",
        headers: {
          ...bearer(c.accessToken),
          "content-type": "application/json; charset=UTF-8",
          "x-upload-content-type": video.mime,
          "x-upload-content-length": String(video.size),
        },
        body: JSON.stringify({
          snippet: { title: name, description: text, categoryId: "22" },
          status: { privacyStatus: visibility ?? "public", selfDeclaredMadeForKids: false },
        }),
      },
    );
    const location = init.headers.get("location");
    if (!init.ok || !location) {
      const data = await readJson(init);
      throw new ProviderError(`YouTube : ${data.error?.message ?? init.status}`);
    }

    const res = await http(
      location,
      { method: "PUT", headers: { "content-type": video.mime }, body: await fileBlob(video) },
      UPLOAD_TIMEOUT,
    );
    const data = await readJson(res);
    if (!res.ok || !data.id) throw new ProviderError(`YouTube a refusé la vidéo : ${data.error?.message ?? res.status}`);
    return { url: `https://youtu.be/${data.id}`, ref: data.id };
  },

  async metrics(c, ref) {
    const res = await http(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(ref)}`, {
      headers: bearer(c.accessToken),
    });
    const data = await readJson(res);
    const stats = data.items?.[0]?.statistics;
    if (!res.ok || !stats) throw new ProviderError(`YouTube : ${data.error?.message ?? "vidéo introuvable."}`);
    return {
      likes: Number(stats.likeCount ?? 0),
      shares: 0,
      comments: Number(stats.commentCount ?? 0),
      views: Number(stats.viewCount ?? 0),
    };
  },
};
