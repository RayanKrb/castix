import { readFile } from "node:fs/promises";
import { type Provider, ProviderError, UPLOAD_TIMEOUT, http, readJson } from "./types";

function instanceUrl(raw: string) {
  const host = raw
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host)) {
    throw new ProviderError("Adresse d'instance invalide (ex. mastodon.social).");
  }
  return `https://${host}`;
}

export const mastodon: Provider = {
  id: "mastodon",

  async connect(input) {
    const base = instanceUrl(input.instance ?? "");
    const token = (input.token ?? "").trim();
    if (!token) throw new ProviderError("Renseigne le jeton d'accès.");
    const res = await http(`${base}/api/v1/accounts/verify_credentials`, {
      headers: { authorization: `Bearer ${token}` },
    });
    const data = await readJson(res);
    if (!res.ok) {
      throw new ProviderError(
        res.status === 401 ? "Jeton d'accès refusé par l'instance." : `Mastodon : ${data.error ?? res.status}`,
      );
    }
    return {
      name: data.display_name || data.username,
      handle: `@${data.username}@${new URL(base).host}`,
      avatar: data.avatar ?? null,
      credentials: { instance: base, token },
    };
  },

  async publish(c, { text, media }) {
    const auth = { authorization: `Bearer ${c.token}` };
    const ids: string[] = [];
    for (const file of media) {
      const form = new FormData();
      form.append("file", new Blob([await readFile(file.path)], { type: file.mime }), file.name);
      const res = await http(`${c.instance}/api/v2/media`, { method: "POST", headers: auth, body: form }, UPLOAD_TIMEOUT);
      const data = await readJson(res);
      if (!res.ok) throw new ProviderError(`Mastodon a refusé « ${file.name} » : ${data.error ?? res.status}`);
      // 202 = média encore en traitement (vidéo) : l'instance répond 200 quand il est prêt.
      for (let i = 0; res.status === 202 && i < 90; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const check = await http(`${c.instance}/api/v1/media/${data.id}`, { headers: auth });
        if (check.status === 200) break;
        if (check.status !== 206) throw new ProviderError(`Mastodon n'a pas pu traiter « ${file.name} ».`);
      }
      ids.push(data.id);
    }
    const res = await http(`${c.instance}/api/v1/statuses`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ status: text, media_ids: ids }),
    });
    const data = await readJson(res);
    if (!res.ok) throw new ProviderError(`Mastodon : ${data.error ?? res.status}`);
    return { url: data.url, ref: data.id };
  },

  async reply(c, ref, text) {
    const res = await http(`${c.instance}/api/v1/statuses`, {
      method: "POST",
      headers: { authorization: `Bearer ${c.token}`, "content-type": "application/json" },
      body: JSON.stringify({ status: text, in_reply_to_id: ref }),
    });
    const data = await readJson(res);
    if (!res.ok) throw new ProviderError(`Mastodon : ${data.error ?? res.status}`);
    return data.id;
  },

  async metrics(c, ref) {
    const res = await http(`${c.instance}/api/v1/statuses/${ref}`, { headers: { authorization: `Bearer ${c.token}` } });
    const data = await readJson(res);
    if (!res.ok) throw new ProviderError(`Mastodon : ${data.error ?? res.status}`);
    return { likes: data.favourites_count ?? 0, shares: data.reblogs_count ?? 0, comments: data.replies_count ?? 0 };
  },

  async repost(c, ref) {
    const res = await http(`${c.instance}/api/v1/statuses/${ref}/reblog`, {
      method: "POST",
      headers: { authorization: `Bearer ${c.token}` },
    });
    if (!res.ok) throw new ProviderError(`Mastodon : ${(await readJson(res)).error ?? res.status}`);
  },
};
