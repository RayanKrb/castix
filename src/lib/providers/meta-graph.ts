// Facebook (pages) et Instagram (comptes professionnels) : même API Graph, même application Meta.

import { type ConnectResult, type Credentials, type OAuthClient, type Provider, ProviderError, UPLOAD_TIMEOUT, fileBlob, http, isVideoFile, readJson } from "./types";

const V = "v24.0";
const GRAPH = `https://graph.facebook.com/${V}`;

async function graph(
  label: string,
  path: string,
  params: Record<string, string>,
  method: "GET" | "POST" = "POST",
  body?: FormData,
  base = GRAPH,
) {
  const query = new URLSearchParams(params);
  const res = await http(
    method === "GET" || body ? `${base}${path}?${query}` : `${base}${path}`,
    method === "GET" ? undefined : { method, body: body ?? query },
    body ? UPLOAD_TIMEOUT : undefined,
  );
  const data = await readJson(res);
  if (!res.ok || data.error) throw new ProviderError(`${label} : ${data.error?.message ?? res.status}`);
  return data;
}

const authUrl =
  (scope: string) =>
  ({ clientId, redirectUri, state }: { clientId: string; redirectUri: string; state: string }) =>
    `https://www.facebook.com/${V}/dialog/oauth?` +
    new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, state, scope, response_type: "code" });

type Page = {
  id: string;
  name: string;
  access_token: string;
  picture?: { data?: { url?: string } };
  instagram_business_account?: { id: string; username: string; profile_picture_url?: string };
};

/** Code OAuth → jeton longue durée → pages gérées (leurs jetons de page n'expirent pas). */
async function pages(label: string, code: string, redirectUri: string, client: OAuthClient): Promise<Page[]> {
  const app = { client_id: client.clientId, client_secret: client.clientSecret };
  const short = await graph(label, "/oauth/access_token", { ...app, redirect_uri: redirectUri, code }, "GET");
  const long = await graph(
    label,
    "/oauth/access_token",
    { ...app, grant_type: "fb_exchange_token", fb_exchange_token: short.access_token },
    "GET",
  );
  const data = await graph(
    label,
    "/me/accounts",
    {
      fields: "id,name,access_token,picture{url},instagram_business_account{id,username,profile_picture_url}",
      limit: "100",
      access_token: long.access_token,
    },
    "GET",
  );
  return data.data ?? [];
}

// ───────── Facebook ─────────

export const facebook: Provider = {
  id: "facebook",

  oauth: {
    authUrl: authUrl("pages_show_list,pages_manage_posts,pages_read_engagement"),
    async exchange({ code, redirectUri, client }) {
      const list = await pages("Facebook", code, redirectUri, client);
      if (list.length === 0) throw new ProviderError("Aucune page Facebook trouvée sur ce compte.");
      return list.map(
        (p): ConnectResult => ({
          name: p.name,
          handle: "Page Facebook",
          avatar: p.picture?.data?.url ?? null,
          credentials: { accessToken: p.access_token, pageId: p.id },
        }),
      );
    },
  },

  async publish(c, { text, media }) {
    const token = { access_token: c.accessToken };
    const video = media.find(isVideoFile);

    if (video) {
      const form = new FormData();
      form.append("source", await fileBlob(video), video.name);
      const data = await graph(
        "Facebook",
        `/${c.pageId}/videos`,
        { ...token, description: text },
        "POST",
        form,
        `https://graph-video.facebook.com/${V}`,
      );
      return { url: `https://www.facebook.com/${c.pageId}/videos/${data.id}`, ref: String(data.id) };
    }

    // Les photos sont déposées sans être publiées, puis attachées au post.
    const attached: Record<string, string> = {};
    for (const [i, file] of media.entries()) {
      const form = new FormData();
      form.append("source", await fileBlob(file), file.name);
      const photo = await graph("Facebook", `/${c.pageId}/photos`, { ...token, published: "false" }, "POST", form);
      attached[`attached_media[${i}]`] = JSON.stringify({ media_fbid: photo.id });
    }
    const post = await graph("Facebook", `/${c.pageId}/feed`, { ...token, message: text, ...attached });
    return { url: `https://www.facebook.com/${post.id}`, ref: String(post.id) };
  },

  // Facebook n'a pas de fil : la suite est publiée en commentaires sous le post.
  async reply(c, ref, text) {
    await graph("Facebook", `/${ref}/comments`, { access_token: c.accessToken, message: text });
    return ref;
  },
};

// ───────── Instagram ─────────

async function waitReady(c: Credentials, id: string) {
  for (let i = 0; i < 100; i++) {
    const s = await graph("Instagram", `/${id}`, { fields: "status_code", access_token: c.accessToken }, "GET");
    if (s.status_code === "FINISHED") return;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") {
      throw new ProviderError("Instagram n'a pas pu traiter le média (format ou durée non acceptés).");
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new ProviderError("Instagram met trop de temps à traiter le média.");
}

export const instagram: Provider = {
  id: "instagram",

  oauth: {
    authUrl: authUrl("pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish"),
    async exchange({ code, redirectUri, client }) {
      const list = (await pages("Instagram", code, redirectUri, client)).filter((p) => p.instagram_business_account);
      if (list.length === 0) {
        throw new ProviderError("Aucun compte Instagram professionnel relié à tes pages Facebook.");
      }
      return list.map((p): ConnectResult => {
        const ig = p.instagram_business_account!;
        return {
          name: ig.username,
          handle: `@${ig.username}`,
          avatar: ig.profile_picture_url ?? null,
          credentials: { accessToken: p.access_token, igId: ig.id },
        };
      });
    },
  },

  async publish(c, { text, media }) {
    if (media.length === 0) throw new ProviderError("Instagram demande une image ou une vidéo.");
    if (media.some((m) => !m.url)) {
      throw new ProviderError(
        "Instagram télécharge les médias depuis Internet : définis APP_URL avec une adresse publique (pas localhost).",
      );
    }
    const token = { access_token: c.accessToken };
    const container = (params: Record<string, string>) => graph("Instagram", `/${c.igId}/media`, { ...token, ...params });
    let creation: string;

    if (media.length === 1) {
      const m = media[0];
      const made = await container(
        isVideoFile(m) ? { media_type: "REELS", video_url: m.url!, caption: text } : { image_url: m.url!, caption: text },
      );
      creation = made.id;
    } else {
      const children: string[] = [];
      for (const m of media) {
        children.push((await container({ image_url: m.url!, is_carousel_item: "true" })).id);
      }
      creation = (await container({ media_type: "CAROUSEL", children: children.join(","), caption: text })).id;
    }

    await waitReady(c, creation);
    const published = await graph("Instagram", `/${c.igId}/media_publish`, { ...token, creation_id: creation });
    const info = await graph("Instagram", `/${published.id}`, { fields: "permalink", ...token }, "GET").catch(() => null);
    return { url: info?.permalink };
  },
};
