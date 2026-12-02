import { readFile } from "node:fs/promises";
import { type Provider, ProviderError, UPLOAD_TIMEOUT, http, readJson } from "./types";

const WEBHOOK = /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;

export const discord: Provider = {
  id: "discord",

  async connect(input) {
    const webhook = (input.webhook ?? "").trim();
    if (!WEBHOOK.test(webhook)) throw new ProviderError("Ce n'est pas une URL de webhook Discord valide.");
    const res = await http(webhook);
    const data = await readJson(res);
    if (!res.ok) throw new ProviderError("Webhook introuvable : il a peut-être été supprimé.");
    const avatar = data.avatar ? `https://cdn.discordapp.com/avatars/${data.id}/${data.avatar}.png?size=128` : null;
    return {
      name: data.name ?? "Webhook Discord",
      handle: "Webhook",
      avatar,
      credentials: { webhook, guild: data.guild_id ?? "" },
    };
  },

  async publish(c, { text, media }) {
    const form = new FormData();
    form.append("payload_json", JSON.stringify({ content: text, allowed_mentions: { parse: [] } }));
    for (const [i, file] of media.entries()) {
      form.append(`files[${i}]`, new Blob([await readFile(file.path)], { type: file.mime }), file.name);
    }
    const res = await http(`${c.webhook}?wait=true`, { method: "POST", body: form }, UPLOAD_TIMEOUT);
    const data = await readJson(res);
    if (!res.ok) throw new ProviderError(`Discord : ${data.message ?? res.status}`);
    return {
      url: c.guild ? `https://discord.com/channels/${c.guild}/${data.channel_id}/${data.id}` : undefined,
      ref: String(data.id),
    };
  },

  // Un webhook ne peut pas « répondre » : la suite part comme message suivant dans le salon.
  async reply(c, _ref, text) {
    const res = await http(`${c.webhook}?wait=true`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: text, allowed_mentions: { parse: [] } }),
    });
    const data = await readJson(res);
    if (!res.ok) throw new ProviderError(`Discord : ${data.message ?? res.status}`);
    return String(data.id);
  },
};
