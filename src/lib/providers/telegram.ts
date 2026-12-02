import { readFile } from "node:fs/promises";
import { type Provider, ProviderError, UPLOAD_TIMEOUT, http, readJson } from "./types";

async function call(token: string, method: string, body: FormData | Record<string, unknown>) {
  const isForm = body instanceof FormData;
  const res = await http(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: isForm ? undefined : { "content-type": "application/json" },
    body: isForm ? body : JSON.stringify(body),
  }, isForm ? UPLOAD_TIMEOUT : undefined);
  const data = await readJson(res);
  if (!data.ok) {
    if (res.status === 401 || res.status === 404) throw new ProviderError("Jeton de bot refusé par Telegram.");
    throw new ProviderError(`Telegram : ${data.description ?? res.status}`);
  }
  return data.result;
}

const kind = (m: { mime: string }) => (m.mime.startsWith("video/") ? "video" : "photo");

type Sent = { message_id: number; chat: { username?: string } };

export const telegram: Provider = {
  id: "telegram",

  async connect(input) {
    const token = (input.token ?? "").trim();
    const chat = (input.chat ?? "").trim();
    if (!/^\d+:[\w-]+$/.test(token)) throw new ProviderError("Le jeton du bot n'a pas le bon format.");
    if (!chat) throw new ProviderError("Renseigne le canal ou le groupe (ex. @moncanal).");
    await call(token, "getMe", {});
    let info;
    try {
      info = await call(token, "getChat", { chat_id: chat });
    } catch {
      throw new ProviderError("Canal introuvable : vérifie son nom et que le bot en est administrateur.");
    }
    return {
      name: info.title ?? info.username ?? chat,
      handle: info.username ? `@${info.username}` : String(info.id),
      avatar: null,
      credentials: { token, chat },
    };
  },

  async publish(c, { text, media }) {
    // Une légende Telegram est limitée à 1024 caractères : au-delà, le texte part dans un message séparé.
    const caption = text.length <= 1024 ? text : "";
    let first: Sent | undefined;

    if (media.length === 1) {
      const form = new FormData();
      form.append("chat_id", c.chat);
      form.append(kind(media[0]), new Blob([await readFile(media[0].path)], { type: media[0].mime }), media[0].name);
      if (caption) form.append("caption", caption);
      first = await call(c.token, kind(media[0]) === "video" ? "sendVideo" : "sendPhoto", form);
    } else if (media.length > 1) {
      const form = new FormData();
      form.append("chat_id", c.chat);
      const group = [];
      for (const [i, file] of media.entries()) {
        form.append(`f${i}`, new Blob([await readFile(file.path)], { type: file.mime }), file.name);
        group.push({ type: kind(file), media: `attach://f${i}`, ...(i === 0 && caption ? { caption } : {}) });
      }
      form.append("media", JSON.stringify(group));
      first = (await call(c.token, "sendMediaGroup", form))[0];
    }

    if (!media.length || !caption) {
      const sent: Sent = await call(c.token, "sendMessage", { chat_id: c.chat, text });
      first ??= sent;
    }
    return {
      url: first?.chat.username ? `https://t.me/${first.chat.username}/${first.message_id}` : undefined,
      ref: first ? String(first.message_id) : undefined,
    };
  },

  async reply(c, ref, text) {
    const sent: Sent = await call(c.token, "sendMessage", {
      chat_id: c.chat,
      text,
      reply_parameters: { message_id: Number(ref) },
    });
    return String(sent.message_id);
  },
};
