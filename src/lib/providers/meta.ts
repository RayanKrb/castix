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
  /** Couleur d'accent du réseau (liens de l'aperçu, pastille). */
  color: string;
  glyph: string;
  maxLength: number;
  /** Champs à saisir pour une connexion directe (sans OAuth). */
  fields: ProviderField[];
  /** Connexion OAuth : libellés des deux clés de l'application développeur. */
  oauth?: { idLabel: string; secretLabel: string; app?: string; https?: boolean };
  media: { video: boolean; requires?: "video" | "media" };
  options?: ("title" | "visibility")[];
  /** Castix sait relever l'engagement de ce réseau, donc y déclencher des plugs. */
  measured?: boolean;
  /** Ce que deviennent les parties suivantes d'un post : un vrai fil, ou des commentaires. */
  thread?: "fil" | "commentaire";
  help: string;
  helpUrl?: string;
};

const KEYS = { idLabel: "Client ID", secretLabel: "Client secret" };

export const PROVIDERS: ProviderMeta[] = [
  {
    id: "youtube",
    name: "YouTube",
    color: "#FF0000",
    glyph: "▶",
    maxLength: 5000,
    fields: [],
    oauth: KEYS,
    media: { video: true, requires: "video" },
    measured: true,
    options: ["title", "visibility"],
    help: "Dans Google Cloud Console : crée un projet, active « YouTube Data API v3 », puis crée un identifiant OAuth de type « Application Web » avec l'adresse de retour ci-dessous. Les Shorts sont détectés automatiquement (vidéo verticale de 3 min max).",
    helpUrl: "https://console.cloud.google.com/apis/credentials",
  },
  {
    id: "tiktok",
    name: "TikTok",
    color: "#FE2C55",
    glyph: "♪",
    maxLength: 2200,
    fields: [],
    oauth: { idLabel: "Client key", secretLabel: "Client secret", https: true },
    media: { video: true, requires: "video" },
    options: ["visibility"],
    help: "Sur TikTok for Developers : crée une application, ajoute « Login Kit » et « Content Posting API » (scope video.publish). Tant que l'application n'est pas auditée par TikTok, les vidéos sont publiées en privé. TikTok exige une adresse de retour en https.",
    helpUrl: "https://developers.tiktok.com/apps",
  },
  {
    id: "instagram",
    name: "Instagram",
    color: "#FF0069",
    glyph: "IG",
    maxLength: 2200,
    fields: [],
    oauth: { idLabel: "App ID", secretLabel: "App secret", app: "facebook" },
    media: { video: true, requires: "media" },
    help: "Même application Meta que Facebook, avec le produit « Instagram » et les droits instagram_basic et instagram_content_publish. Il faut un compte Instagram professionnel relié à une page Facebook. Instagram télécharge tes médias depuis Internet : APP_URL doit être une adresse publique.",
    helpUrl: "https://developers.facebook.com/apps",
  },
  {
    id: "facebook",
    name: "Facebook",
    color: "#0866FF",
    glyph: "f",
    maxLength: 63206,
    fields: [],
    oauth: { idLabel: "App ID", secretLabel: "App secret", app: "facebook" },
    media: { video: true },
    thread: "commentaire",
    help: "Sur Meta for Developers : crée une application de type « Business », ajoute « Facebook Login » avec l'adresse de retour ci-dessous. Castix publie sur tes pages (droits pages_show_list, pages_manage_posts, pages_read_engagement).",
    helpUrl: "https://developers.facebook.com/apps",
  },
  {
    id: "x",
    name: "X",
    color: "#1D9BF0",
    glyph: "X",
    maxLength: 280,
    fields: [],
    oauth: KEYS,
    media: { video: false },
    thread: "fil",
    help: "Sur le portail développeur X : crée une application, active « OAuth 2.0 » en type « Web App » avec les droits lecture et écriture, et ajoute l'adresse de retour ci-dessous. Copie le Client ID et le Client Secret OAuth 2.0.",
    helpUrl: "https://developer.x.com/en/portal/dashboard",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    color: "#0A66C2",
    glyph: "in",
    maxLength: 3000,
    fields: [],
    oauth: KEYS,
    media: { video: true },
    thread: "commentaire",
    help: "Sur LinkedIn Developers : crée une application, ajoute les produits « Sign In with LinkedIn using OpenID Connect » et « Share on LinkedIn », puis l'adresse de retour ci-dessous dans l'onglet Auth.",
    helpUrl: "https://www.linkedin.com/developers/apps",
  },
  {
    id: "bluesky",
    name: "Bluesky",
    color: "#1185FE",
    glyph: "B",
    maxLength: 300,
    fields: [
      { key: "identifier", label: "Identifiant", placeholder: "toi.bsky.social" },
      { key: "password", label: "Mot de passe d'application", placeholder: "xxxx-xxxx-xxxx-xxxx", secret: true },
    ],
    media: { video: false },
    measured: true,
    thread: "fil",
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
    media: { video: true },
    measured: true,
    thread: "fil",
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
    media: { video: true },
    thread: "fil",
    help: "Dans ton serveur : Paramètres du salon → Intégrations → Webhooks → Nouveau webhook → Copier l'URL.",
  },
  {
    id: "telegram",
    name: "Telegram",
    color: "#26A5E4",
    glyph: "T",
    maxLength: 4096,
    fields: [
      { key: "token", label: "Jeton du bot", placeholder: "123456:ABC-DEF…", secret: true },
      { key: "chat", label: "Canal ou groupe", placeholder: "@moncanal ou -1001234567890" },
    ],
    media: { video: true },
    thread: "fil",
    help: "Crée un bot avec @BotFather, copie son jeton, puis ajoute le bot comme administrateur de ton canal.",
  },
];

export const UPCOMING = ["Threads", "Pinterest", "Reddit", "Twitch", "Slack", "Dribbble"];

export function providerMeta(id: string): ProviderMeta {
  return (
    PROVIDERS.find((p) => p.id === id) ?? {
      id,
      name: id,
      color: "#888888",
      glyph: "?",
      maxLength: 500,
      fields: [],
      media: { video: false },
      help: "",
    }
  );
}

/** Réseau sous lequel sont rangées les clés d'application (Instagram partage celles de Facebook). */
export const appKeyOf = (id: string) => providerMeta(id).oauth?.app ?? id;

/** Longueur telle que la comptent les réseaux (graphèmes, pas unités UTF-16). */
export function countChars(text: string): number {
  let n = 0;
  for (const _ of new Intl.Segmenter().segment(text)) n++;
  return n;
}
