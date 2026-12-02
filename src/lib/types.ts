export type MediaDTO = { id: string; name: string; mime: string; size: number };

export type ChannelDTO = {
  id: string;
  provider: string;
  name: string;
  handle: string;
  avatar: string | null;
  /** Conservé mais plus proposé pour publier. */
  disabled: boolean;
  /** Créneaux habituels au format HH:MM. */
  slots: string[];
  customerId: string | null;
  /** Plugs : seuils de likes (null = désactivé) et texte du commentaire automatique. */
  plugRepost: number | null;
  plugComment: number | null;
  plugCommentText: string;
};

export type CustomerDTO = { id: string; name: string };

export type CommentDTO = { id: string; author: string; content: string; createdAt: string };

export type WebhookDTO = { id: string; url: string };

export type TargetDTO = {
  id: string;
  channelId: string;
  status: "PENDING" | "PUBLISHED" | "FAILED";
  url: string | null;
  error: string | null;
  /** Texte propre à ce canal, sinon null (texte global). */
  content: string | null;
  likes: number;
  shares: number;
  comments: number;
  views: number;
  /** Dernier relevé de l'engagement, ou null si ce réseau n'est pas mesuré. */
  metricsAt: string | null;
};

export type FeedDTO = { id: string; url: string; title: string; channelIds: string[]; error: string | null; checkedAt: string | null };

/** Bloc de texte réutilisable : une signature, ou un groupe de hashtags. */
export type SignatureDTO = { id: string; name: string; content: string; isDefault: boolean; kind: "signature" | "hashtags" };

export type SetDTO = { id: string; name: string; channelIds: string[] };

export type PostStatus = "DRAFT" | "SCHEDULED" | "PUBLISHING" | "PUBLISHED" | "PARTIAL" | "FAILED";

export type Visibility = "public" | "unlisted" | "private";

/** Options propres à certains réseaux (titre YouTube, visibilité YouTube/TikTok). */
export type PostSettings = { title?: string; visibility?: Visibility };

export type PostDTO = {
  id: string;
  content: string;
  status: PostStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
  media: MediaDTO[];
  settings: PostSettings;
  /** Parties suivantes du fil (réponses ou commentaires selon le réseau). */
  thread: string[];
  /** Identifiants de tags. */
  tags: string[];
  /** Post récurrent : intervalle en jours, sinon null. */
  repeatDays: number | null;
  previewToken: string | null;
  /** Retours laissés sur la page d'aperçu public. */
  comments: CommentDTO[];
  targets: TargetDTO[];
};

export type TagDTO = { id: string; name: string; color: string };

export const REPEAT_OPTIONS: { days: number; label: string }[] = [
  { days: 1, label: "Tous les jours" },
  { days: 2, label: "Tous les 2 jours" },
  { days: 7, label: "Chaque semaine" },
  { days: 14, label: "Toutes les 2 semaines" },
  { days: 30, label: "Tous les 30 jours" },
];

export function parseList(json: string): string[] {
  try {
    const list = JSON.parse(json);
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function parseSettings(json: string): PostSettings {
  try {
    const s = JSON.parse(json);
    return {
      title: typeof s?.title === "string" ? s.title.slice(0, 100) : undefined,
      visibility: ["public", "unlisted", "private"].includes(s?.visibility) ? s.visibility : undefined,
    };
  } catch {
    return {};
  }
}

export type Role = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

export type UserDTO = { id: string; name: string; email: string; role: Role };

export type InviteDTO = { id: string; token: string; role: Role };

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Propriétaire",
  ADMIN: "Administrateur",
  MEMBER: "Membre",
  VIEWER: "Lecteur",
};

export const ROLE_HELP: Record<Role, string> = {
  OWNER: "Tous les droits, y compris gérer les autres propriétaires.",
  ADMIN: "Gère les canaux, l'équipe et les réglages, en plus des posts.",
  MEMBER: "Écrit, programme et publie des posts ; gère la médiathèque.",
  VIEWER: "Consulte le calendrier et les publications, sans rien modifier.",
};
