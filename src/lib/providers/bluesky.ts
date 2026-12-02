import { readFile } from "node:fs/promises";
import { type Credentials, type Provider, ProviderError, http, readJson } from "./types";

const PDS = "https://bsky.social";

async function session(c: Credentials) {
  const res = await http(`${PDS}/xrpc/com.atproto.server.createSession`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: c.identifier, password: c.password }),
  });
  const data = await readJson(res);
  if (!res.ok) {
    throw new ProviderError(
      res.status === 401
        ? "Identifiant ou mot de passe d'application refusé par Bluesky."
        : `Bluesky : ${data.message ?? res.status}`,
    );
  }
  return data as { accessJwt: string; did: string; handle: string };
}

/** Liens et hashtags cliquables : Bluesky veut des positions en octets UTF-8. */
function facets(text: string) {
  const enc = new TextEncoder();
  const bytes = (i: number) => enc.encode(text.slice(0, i)).length;
  const out: unknown[] = [];
  for (const m of text.matchAll(/https?:\/\/[^\s<>"')\]]+/g)) {
    const uri = m[0].replace(/[.,;:!?]+$/, "");
    out.push({
      index: { byteStart: bytes(m.index), byteEnd: bytes(m.index + uri.length) },
      features: [{ $type: "app.bsky.richtext.facet#link", uri }],
    });
  }
  for (const m of text.matchAll(/(^|\s)(#[\p{L}\p{N}_]+)/gu)) {
    const start = m.index + m[1].length;
    out.push({
      index: { byteStart: bytes(start), byteEnd: bytes(start + m[2].length) },
      features: [{ $type: "app.bsky.richtext.facet#tag", tag: m[2].slice(1) }],
    });
  }
  return out;
}

export const bluesky: Provider = {
  id: "bluesky",

  async connect(input) {
    const identifier = (input.identifier ?? "").trim().replace(/^@/, "");
    const password = (input.password ?? "").trim();
    if (!identifier || !password) throw new ProviderError("Renseigne l'identifiant et le mot de passe d'application.");
    const s = await session({ identifier, password });
    let name = s.handle;
    let avatar: string | null = null;
    const res = await http(
      `https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(s.did)}`,
    );
    if (res.ok) {
      const p = await readJson(res);
      name = p.displayName || s.handle;
      avatar = p.avatar ?? null;
    }
    return { name, handle: `@${s.handle}`, avatar, credentials: { identifier, password } };
  },

  async publish(c, { text, media }) {
    if (media.some((m) => m.mime.startsWith("video/"))) {
      throw new ProviderError("La vidéo sur Bluesky n'est pas encore prise en charge par Castix.");
    }
    const s = await session(c);
    const auth = { authorization: `Bearer ${s.accessJwt}` };

    const images = [];
    for (const file of media) {
      const body = await readFile(file.path);
      if (body.length > 976_560) {
        throw new ProviderError(`Bluesky limite les images à 1 Mo : « ${file.name} » est trop lourde.`);
      }
      const res = await http(`${PDS}/xrpc/com.atproto.repo.uploadBlob`, {
        method: "POST",
        headers: { ...auth, "content-type": file.mime },
        body,
      });
      const data = await readJson(res);
      if (!res.ok) throw new ProviderError(`Bluesky a refusé l'image « ${file.name} » : ${data.message ?? res.status}`);
      images.push({ alt: "", image: data.blob });
    }

    const record: Record<string, unknown> = {
      $type: "app.bsky.feed.post",
      text,
      createdAt: new Date().toISOString(),
    };
    const f = facets(text);
    if (f.length) record.facets = f;
    if (images.length) record.embed = { $type: "app.bsky.embed.images", images };

    const res = await http(`${PDS}/xrpc/com.atproto.repo.createRecord`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ repo: s.did, collection: "app.bsky.feed.post", record }),
    });
    const data = await readJson(res);
    if (!res.ok) throw new ProviderError(`Bluesky : ${data.message ?? res.status}`);
    const rkey = String(data.uri).split("/").pop();
    const self = { uri: data.uri, cid: data.cid };
    return { url: `https://bsky.app/profile/${s.handle}/post/${rkey}`, ref: JSON.stringify({ root: self, parent: self }) };
  },

  async reply(c, ref, text) {
    const s = await session(c);
    const thread = JSON.parse(ref) as { root: unknown; parent: unknown };
    const record: Record<string, unknown> = {
      $type: "app.bsky.feed.post",
      text,
      createdAt: new Date().toISOString(),
      reply: thread,
    };
    const f = facets(text);
    if (f.length) record.facets = f;
    const res = await http(`${PDS}/xrpc/com.atproto.repo.createRecord`, {
      method: "POST",
      headers: { authorization: `Bearer ${s.accessJwt}`, "content-type": "application/json" },
      body: JSON.stringify({ repo: s.did, collection: "app.bsky.feed.post", record }),
    });
    const data = await readJson(res);
    if (!res.ok) throw new ProviderError(`Bluesky : ${data.message ?? res.status}`);
    return JSON.stringify({ root: thread.root, parent: { uri: data.uri, cid: data.cid } });
  },

  async metrics(_c, ref) {
    const { root } = JSON.parse(ref) as { root: { uri: string } };
    const res = await http(`https://public.api.bsky.app/xrpc/app.bsky.feed.getPosts?uris=${encodeURIComponent(root.uri)}`);
    const data = await readJson(res);
    const post = data.posts?.[0];
    if (!res.ok || !post) throw new ProviderError("Bluesky : post introuvable.");
    return { likes: post.likeCount ?? 0, shares: (post.repostCount ?? 0) + (post.quoteCount ?? 0), comments: post.replyCount ?? 0 };
  },

  async repost(c, ref) {
    const s = await session(c);
    const { root } = JSON.parse(ref) as { root: unknown };
    const res = await http(`${PDS}/xrpc/com.atproto.repo.createRecord`, {
      method: "POST",
      headers: { authorization: `Bearer ${s.accessJwt}`, "content-type": "application/json" },
      body: JSON.stringify({
        repo: s.did,
        collection: "app.bsky.feed.repost",
        record: { $type: "app.bsky.feed.repost", subject: root, createdAt: new Date().toISOString() },
      }),
    });
    if (!res.ok) throw new ProviderError(`Bluesky : ${(await readJson(res)).message ?? res.status}`);
  },
};
