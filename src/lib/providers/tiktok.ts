import { open } from "node:fs/promises";
import { type Provider, ProviderError, UPLOAD_TIMEOUT, bearer, expiry, http, isVideoFile, readJson, tokenPost } from "./types";

const API = "https://open.tiktokapis.com/v2";
const MB = 1024 * 1024;

export const tiktok: Provider = {
  id: "tiktok",

  oauth: {
    authUrl: ({ clientId, redirectUri, state }) =>
      "https://www.tiktok.com/v2/auth/authorize/?" +
      new URLSearchParams({
        client_key: clientId,
        scope: "user.info.basic,video.publish",
        response_type: "code",
        redirect_uri: redirectUri,
        state,
      }),

    async exchange({ code, redirectUri, client }) {
      const t = await tokenPost(`${API}/oauth/token/`, {
        client_key: client.clientId,
        client_secret: client.clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      });
      const res = await http(`${API}/user/info/?fields=open_id,display_name,avatar_url`, {
        headers: bearer(t.access_token),
      });
      const data = await readJson(res);
      const user = data.data?.user;
      if (!res.ok || !user) throw new ProviderError(`TikTok : ${data.error?.message ?? res.status}`);
      return [
        {
          name: user.display_name,
          handle: "Compte TikTok",
          avatar: user.avatar_url ?? null,
          credentials: {
            accessToken: t.access_token,
            refreshToken: t.refresh_token ?? "",
            expiresAt: expiry(t.expires_in),
            openId: t.open_id ?? user.open_id,
          },
        },
      ];
    },

    async refresh(c, client) {
      if (!c.refreshToken) throw new ProviderError("Session TikTok expirée : reconnecte le compte.");
      const t = await tokenPost(`${API}/oauth/token/`, {
        client_key: client.clientId,
        client_secret: client.clientSecret,
        grant_type: "refresh_token",
        refresh_token: c.refreshToken,
      });
      return { ...c, accessToken: t.access_token, refreshToken: t.refresh_token ?? c.refreshToken, expiresAt: expiry(t.expires_in) };
    },
  },

  async publish(c, { text, media, visibility }) {
    const video = media.find(isVideoFile);
    if (!video) throw new ProviderError("TikTok demande une vidéo.");

    // TikTok : un seul morceau jusqu'à 64 Mo, sinon des morceaux de 10 Mo (le dernier absorbe le reste).
    const chunk = video.size <= 64 * MB ? video.size : 10 * MB;
    const count = Math.max(1, Math.floor(video.size / chunk));

    const init = await http(`${API}/post/publish/video/init/`, {
      method: "POST",
      headers: { ...bearer(c.accessToken), "content-type": "application/json; charset=UTF-8" },
      body: JSON.stringify({
        post_info: {
          title: text.slice(0, 2200),
          privacy_level: visibility === "public" ? "PUBLIC_TO_EVERYONE" : "SELF_ONLY",
          disable_comment: false,
          disable_duet: false,
          disable_stitch: false,
        },
        source_info: { source: "FILE_UPLOAD", video_size: video.size, chunk_size: chunk, total_chunk_count: count },
      }),
    });
    const data = await readJson(init);
    const target = data.data?.upload_url;
    if (!init.ok || !target) throw new ProviderError(`TikTok : ${data.error?.message ?? init.status}`);

    const file = await open(video.path, "r");
    try {
      for (let i = 0; i < count; i++) {
        const start = i * chunk;
        const end = i === count - 1 ? video.size : start + chunk;
        const part = Buffer.alloc(end - start);
        await file.read(part, 0, part.length, start);
        const res = await http(
          target,
          {
            method: "PUT",
            headers: { "content-type": video.mime, "content-range": `bytes ${start}-${end - 1}/${video.size}` },
            body: new Uint8Array(part),
          },
          UPLOAD_TIMEOUT,
        );
        if (!res.ok) throw new ProviderError(`TikTok n'a pas reçu la vidéo (${res.status}).`);
      }
    } finally {
      await file.close();
    }
    // TikTok traite la vidéo de son côté et ne renvoie pas de lien : elle apparaît sur le profil une fois prête.
    return {};
  },
};
