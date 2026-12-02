// Métadonnées des réseaux : importable côté client (aucun code serveur ici).

export type ProviderField = {
  key: string;
  label: string;
  placeholder?: string;
  secret?: boolean;
};

export type ProviderMeta = {
  id: string;
  name: string;
  color: string;
  glyph: string;
  maxLength: number;
  fields: ProviderField[];
  help: string;
  helpUrl?: string;
};

export const PROVIDERS: ProviderMeta[] = [
  {
    id: "bluesky",
    name: "Bluesky",
    color: "#0A7AFF",
    glyph: "B",
    maxLength: 300,
    fields: [
      { key: "identifier", label: "Identifiant", placeholder: "toi.bsky.social" },
      { key: "password", label: "Mot de passe d'application", placeholder: "xxxx-xxxx-xxxx-xxxx", secret: true },
    ],
    help: "Crée un mot de passe d'application dans Paramètres → Confidentialité et sécurité → Mots de passe d'application. N'utilise pas ton mot de passe principal.",
    helpUrl: "https://bsky.app/settings/app-passwords",
  },
  {
    id: "mastodon",
    name: "Mastodon",
    color: "#6364FF",
    glyph: "M",
    maxLength: 500,
    fields: [
      { key: "instance", label: "Instance", placeholder: "mastodon.social" },
      { key: "token", label: "Jeton d'accès", placeholder: "Jeton de ton application", secret: true },
    ],
    help: "Sur ton instance : Préférences → Développement → Nouvelle application, avec les droits read:accounts, write:statuses et write:media. Copie ensuite « Votre jeton d'accès ».",
  },
  {
    id: "discord",
    name: "Discord",
    color: "#5865F2",
    glyph: "D",
    maxLength: 2000,
    fields: [
      { key: "webhook", label: "URL du webhook", placeholder: "https://discord.com/api/webhooks/…", secret: true },
    ],
    help: "Dans ton serveur : Paramètres du salon → Intégrations → Webhooks → Nouveau webhook → Copier l'URL.",
  },
  {
    id: "telegram",
    name: "Telegram",
    color: "#27A7E7",
    glyph: "T",
    maxLength: 4096,
    fields: [
      { key: "token", label: "Jeton du bot", placeholder: "123456:ABC-DEF…", secret: true },
      { key: "chat", label: "Canal ou groupe", placeholder: "@moncanal ou -1001234567890" },
    ],
    help: "Crée un bot avec @BotFather, copie son jeton, puis ajoute le bot comme administrateur de ton canal.",
  },
];

export const UPCOMING = ["X", "Instagram", "TikTok", "LinkedIn", "YouTube", "Threads", "Facebook", "Pinterest"];

export function providerMeta(id: string): ProviderMeta {
  return (
    PROVIDERS.find((p) => p.id === id) ?? { id, name: id, color: "#888888", glyph: "?", maxLength: 500, fields: [], help: "" }
  );
}

/** Longueur telle que la comptent les réseaux (graphèmes, pas unités UTF-16). */
export function countChars(text: string): number {
  let n = 0;
  for (const _ of new Intl.Segmenter().segment(text)) n++;
  return n;
}
