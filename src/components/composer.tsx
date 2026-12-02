"use client";

import {
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  Hash,
  ImagePlus,
  Images,
  Link2,
  ListPlus,
  Repeat,
  LoaderCircle,
  PenLine,
  RotateCw,
  Send,
  Signature,
  Trash2,
  TriangleAlert,
  Undo2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createTag, deletePost, fetchMedia, retryPost, savePost, sharePost } from "@/lib/actions";
import { countChars, providerMeta } from "@/lib/providers/meta";
import { type ChannelDTO, type MediaDTO, type PostSettings, REPEAT_OPTIONS, type Visibility } from "@/lib/types";
import type { ComposerInit } from "./app-context";
import { useApp } from "./app-context";
import { Button, ChannelAvatar, CloseButton, MediaThumb, Modal, ProviderDot, StatusBadge, cn } from "./ui";

const MAX_MEDIA = 4;
const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/quicktime,video/webm";
const isVideo = (m: { mime?: string; type?: string }) => (m.mime ?? m.type ?? "").startsWith("video/");
const VISIBILITY: { id: Visibility; label: string }[] = [
  { id: "public", label: "Publique" },
  { id: "unlisted", label: "Non répertoriée" },
  { id: "private", label: "Privée" },
];

/** Date → valeur d'un <input type="datetime-local"> en heure locale. */
function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function nextHour() {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return d;
}

export function Composer({ init, onClose }: { init: ComposerInit; onClose: () => void }) {
  const { channels, signatures, sets, tags, customers, report, toast, openComposer } = useApp();
  const router = useRouter();
  const post = init.post;
  const locked = !!post && ["PUBLISHED", "PARTIAL", "PUBLISHING"].includes(post.status);

  const [content, setContent] = useState(() => {
    if (post) return post.content;
    if (init.seed) return init.seed.content;
    // Nouveau post : la signature par défaut est déjà en place.
    const auto = signatures.find((s) => s.isDefault && s.kind === "signature");
    return auto ? `\n\n${auto.content}` : "";
  });
  const [overrides, setOverrides] = useState<Record<string, string>>(() =>
    Object.fromEntries((post?.targets ?? []).filter((t) => t.content !== null).map((t) => [t.channelId, t.content!])),
  );
  const [media, setMedia] = useState<MediaDTO[]>(post?.media ?? init.seed?.media ?? []);
  const [settings, setSettings] = useState<PostSettings>(post?.settings ?? init.seed?.settings ?? {});
  const [thread, setThread] = useState<string[]>(post?.thread ?? []);
  const [tagIds, setTagIds] = useState<string[]>(post?.tags ?? []);
  const [repeatDays, setRepeatDays] = useState<number | null>(post?.repeatDays ?? null);
  const [newTag, setNewTag] = useState("");
  const [selected, setSelected] = useState<string[]>(() => {
    const known = new Set(channels.map((c) => c.id));
    const from = post?.targets.map((t) => t.channelId) ?? init.seed?.channelIds;
    if (from) return from.filter((id) => known.has(id));
    return channels.length === 1 ? [channels[0].id] : [];
  });
  const [when, setWhen] = useState(() =>
    toLocalInput(post?.scheduledAt && !locked ? new Date(post.scheduledAt) : (init.date ?? nextHour())),
  );
  const [activeTab, setActiveTab] = useState("global");
  const [side, setSide] = useState<"preview" | "library">("preview");
  const [library, setLibrary] = useState<MediaDTO[] | null>(null);
  const [signatureMenu, setSignatureMenu] = useState(false);
  const [hashtagMenu, setHashtagMenu] = useState(false);
  const blocks = signatures.filter((s) => s.kind === "signature");
  const hashtagGroups = signatures.filter((s) => s.kind === "hashtags");
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const chosen = channels.filter((c) => selected.includes(c.id));
  // Onglet d'édition : « global » ou un canal choisi (retour au global si le canal est désélectionné).
  const tab = chosen.some((c) => c.id === activeTab) ? activeTab : "global";
  const tabChannel = chosen.find((c) => c.id === tab);
  const custom = tab !== "global" && overrides[tab] !== undefined;
  const text = tab === "global" ? content : (overrides[tab] ?? content);
  const effective = (c: ChannelDTO) => overrides[c.id] ?? content;

  const metas = useMemo(() => {
    const seen = new Map<string, ReturnType<typeof providerMeta>>();
    for (const c of chosen) seen.set(c.provider, providerMeta(c.provider));
    return [...seen.values()];
  }, [chosen]);
  const counts = chosen.map((c) => {
    const meta = providerMeta(c.provider);
    const length = countChars(overrides[c.id] ?? content);
    return { channel: c, meta, length, over: length - meta.maxLength, custom: overrides[c.id] !== undefined };
  });
  // Un compteur par réseau, sauf si un canal a son propre texte.
  const chips = counts.filter(
    (x, i) => x.custom || counts.findIndex((y) => !y.custom && y.meta.id === x.meta.id) === i,
  );
  const tooLong = counts.some((x) => x.over > 0);
  const wantsTitle = metas.some((l) => l.options?.includes("title"));
  const wantsVisibility = metas.some((l) => l.options?.includes("visibility"));
  const hasVideo = media.some(isVideo);
  // Ce que les canaux choisis exigent et que le post n'a pas encore.
  const missing = metas
    .map((l) =>
      l.media.requires === "video" && !hasVideo
        ? `${l.name} demande une vidéo.`
        : l.media.requires === "media" && media.length === 0
          ? `${l.name} demande une image ou une vidéo.`
          : hasVideo && !l.media.video
            ? `La vidéo n'est pas encore prise en charge sur ${l.name}.`
            : null,
    )
    .filter((m) => m !== null);
  const previewChannel = tabChannel ?? chosen[0];
  // Suite du fil : vrai fil, commentaires, ou rien selon le réseau.
  const threadable = metas.filter((m) => m.thread);
  const unthreadable = metas.filter((m) => !m.thread).map((m) => m.name);
  const partLabel = threadable.length > 0 && threadable.every((m) => m.thread === "commentaire") ? "commentaire" : "suite";
  const partLimit = threadable.length ? Math.min(...threadable.map((m) => m.maxLength)) : null;

  async function addTag() {
    const name = newTag.trim();
    if (!name) return;
    const result = await createTag(name);
    if (!result.ok) return toast(result.error, true);
    setNewTag("");
    if (result.id) setTagIds((ids) => (ids.includes(result.id!) ? ids : [...ids, result.id!]));
    startTransition(() => router.refresh());
  }

  useEffect(() => {
    if (side === "library" && library === null) void fetchMedia().then(setLibrary);
  }, [side, library]);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  function write(value: string) {
    if (tab === "global") setContent(value);
    else setOverrides((o) => ({ ...o, [tab]: value }));
  }

  function resetToGlobal() {
    setOverrides((o) => {
      const { [tab]: _, ...rest } = o;
      return rest;
    });
  }

  /** Ajoute un média au post en respectant les règles (4 images, ou une seule vidéo). */
  function canAdd(current: MediaDTO[], incoming: { mime?: string; type?: string }) {
    if (current.some(isVideo) || (isVideo(incoming) && current.length > 0)) {
      toast("Une vidéo doit être le seul média du post.", true);
      return false;
    }
    if (current.length >= MAX_MEDIA) {
      toast(`${MAX_MEDIA} images maximum par post.`, true);
      return false;
    }
    return true;
  }

  async function addFiles(files: File[]) {
    let current = media;
    for (const file of files) {
      if (!canAdd(current, file)) break;
      setUploading((n) => n + 1);
      try {
        const body = new FormData();
        body.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body });
        const data = await res.json();
        if (!res.ok) toast(data.error ?? "L'envoi du fichier a échoué.", true);
        else {
          current = [...current, data];
          setMedia(current);
          setLibrary((l) => (l ? [data, ...l] : l));
        }
      } catch {
        toast("L'envoi du fichier a échoué.", true);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  function pick(m: MediaDTO) {
    if (media.some((x) => x.id === m.id)) setMedia((list) => list.filter((x) => x.id !== m.id));
    else if (canAdd(media, m)) setMedia((list) => [...list, m]);
  }

  function done() {
    startTransition(() => router.refresh());
    onClose();
  }

  async function submit(mode: "draft" | "schedule" | "now") {
    setError(null);
    setBusy(mode);
    const result = await savePost({
      id: post?.id,
      content,
      channelIds: selected,
      media,
      settings,
      overrides: Object.fromEntries(Object.entries(overrides).filter(([id]) => selected.includes(id))),
      thread,
      tags: tagIds,
      repeatDays,
      scheduledAt: when ? new Date(when).toISOString() : null,
      mode,
    });
    setBusy(null);
    if (!result.ok) return setError(result.error);
    report(result);
    done();
  }

  async function run(name: string, action: () => ReturnType<typeof deletePost>) {
    setBusy(name);
    const result = await action();
    setBusy(null);
    if (report(result)) done();
  }

  /** Copie le lien de la page publique du post, à envoyer pour validation. */
  async function share() {
    if (!post) return;
    const result = await sharePost(post.id);
    if (!result.ok) return toast(result.error, true);
    await navigator.clipboard.writeText(`${window.location.origin}/p/${result.value}`).catch(() => null);
    toast("Lien d'aperçu copié. Envoie-le pour recueillir des retours.");
    startTransition(() => router.refresh());
  }

  const working = busy !== null || uploading > 0;

  return (
    <Modal onClose={onClose} label={post ? "Modifier le post" : "Nouveau post"} className="sm:max-w-[1020px]">
      <div className="flex items-center justify-between border-b border-line py-3 pl-6 pr-3">
        <div className="flex items-center gap-3">
          <h2 className="text-[17px] font-semibold tracking-tight">
            {locked ? "Détails du post" : post ? "Modifier le post" : "Nouveau post"}
          </h2>
          {post && <StatusBadge status={post.status} />}
        </div>
        <CloseButton onClick={onClose} />
      </div>

      <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[minmax(0,1fr)_380px] md:overflow-hidden">
        {/* Éditeur */}
        <div className="flex min-h-0 flex-col gap-4 p-6 md:overflow-y-auto">
          {channels.length === 0 ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-sm">
              <span>Connecte un canal pour pouvoir publier. Tu peux déjà écrire un brouillon.</span>
              <Link href="/channels" onClick={onClose} className="shrink-0 font-semibold text-accent hover:underline">
                Connecter
              </Link>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center gap-2 pb-2">
                <p className="mr-auto text-xs font-medium text-sub">Publier sur</p>
                {!locked &&
                  customers.map((cu) => (
                    <button
                      key={cu.id}
                      type="button"
                      onClick={() => setSelected(channels.filter((c) => c.customerId === cu.id && !c.disabled).map((c) => c.id))}
                      className="h-6 rounded-full border border-line px-2.5 text-xs font-medium text-sub transition hover:text-fg"
                    >
                      {cu.name}
                    </button>
                  ))}
                {!locked &&
                  sets.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelected(s.channelIds.filter((id) => channels.some((c) => c.id === id && !c.disabled)))}
                      className="h-6 rounded-full bg-muted px-2.5 text-xs font-medium text-sub transition hover:bg-line hover:text-fg"
                    >
                      {s.name}
                    </button>
                  ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {channels
                  .filter((c) => !c.disabled || selected.includes(c.id))
                  .map((c) => {
                  const on = selected.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={locked}
                      aria-pressed={on}
                      onClick={() => toggle(c.id)}
                      className={cn(
                        "flex items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-sm font-medium transition",
                        on
                          ? "border-accent bg-accent-soft text-fg"
                          : "border-line text-sub opacity-70 hover:opacity-100 disabled:hidden",
                      )}
                    >
                      <ChannelAvatar channel={c} size={28} />
                      <span className="max-w-[140px] truncate">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div
            className={cn(
              "flex flex-1 flex-col rounded-3xl border bg-bg transition focus-within:border-faint",
              tooLong ? "border-bad" : "border-line",
            )}
            onDragOver={(e) => !locked && e.preventDefault()}
            onDrop={(e) => {
              if (locked) return;
              e.preventDefault();
              void addFiles([...e.dataTransfer.files].filter((f) => /^(image|video)\//.test(f.type)));
            }}
          >
            {/* Texte global ou propre à un canal */}
            {chosen.length > 0 && (
              <div className="flex items-center gap-1 overflow-x-auto border-b border-line px-2.5 py-2">
                <TabButton active={tab === "global"} onClick={() => setActiveTab("global")}>
                  Global
                </TabButton>
                {chosen.map((c) => (
                  <TabButton key={c.id} active={tab === c.id} onClick={() => setActiveTab(c.id)}>
                    <ProviderDot provider={c.provider} size={16} />
                    <span className="max-w-[110px] truncate">{c.name}</span>
                    {overrides[c.id] !== undefined && <span className="size-1.5 rounded-full bg-accent" title="Texte personnalisé" />}
                  </TabButton>
                ))}
              </div>
            )}

            {tabChannel && !locked && (
              <div className="flex items-center justify-between gap-3 px-5 pt-3 text-[13px] text-sub">
                {custom ? (
                  <>
                    <span>Texte propre à {tabChannel.name} : le global ne le modifie plus.</span>
                    <Button variant="ghost" size="sm" onClick={resetToGlobal}>
                      <Undo2 className="size-3.5" />
                      Revenir au global
                    </Button>
                  </>
                ) : (
                  <>
                    <span>{tabChannel.name} reprend le texte global.</span>
                    <Button variant="soft" size="sm" onClick={() => setOverrides((o) => ({ ...o, [tab]: content }))}>
                      <PenLine className="size-3.5" />
                      Personnaliser
                    </Button>
                  </>
                )}
              </div>
            )}

            <textarea
              autoFocus={!locked}
              readOnly={locked || (tab !== "global" && !custom)}
              value={text}
              onChange={(e) => write(e.target.value)}
              onPaste={(e) => {
                const files = [...e.clipboardData.files].filter((f) => /^(image|video)\//.test(f.type));
                if (files.length && !locked) {
                  e.preventDefault();
                  void addFiles(files);
                }
              }}
              placeholder="Quoi de neuf à diffuser ?"
              className={cn(
                "min-h-[180px] flex-1 resize-none bg-transparent px-5 pt-4 text-[15px] leading-relaxed outline-none placeholder:text-faint",
                tab !== "global" && !custom && "text-sub",
              )}
            />

            {(media.length > 0 || uploading > 0) && (
              <div className="flex flex-wrap gap-2 px-4 pb-2">
                {media.map((m) => (
                  <div key={m.id} className="group relative size-20 overflow-hidden rounded-2xl border border-line">
                    <MediaThumb media={m} className="size-full object-cover" />
                    {!locked && (
                      <button
                        type="button"
                        aria-label={`Retirer ${m.name}`}
                        onClick={() => setMedia((list) => list.filter((x) => x.id !== m.id))}
                        className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/65 text-white opacity-0 transition focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {uploading > 0 && (
                  <div className="grid size-20 place-items-center rounded-2xl border border-dashed border-line text-sub">
                    <LoaderCircle className="size-5 animate-spin" />
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1 px-3 pb-3 pt-1">
              {!locked && (
                <>
                  <input
                    ref={fileInput}
                    type="file"
                    accept={ACCEPT}
                    multiple
                    hidden
                    onChange={(e) => {
                      void addFiles([...(e.target.files ?? [])]);
                      e.target.value = "";
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={media.length >= MAX_MEDIA || hasVideo}
                    onClick={() => fileInput.current?.click()}
                  >
                    <ImagePlus className="size-4" />
                    Importer
                  </Button>
                  <Button
                    variant={side === "library" ? "soft" : "ghost"}
                    size="sm"
                    onClick={() => setSide((s) => (s === "library" ? "preview" : "library"))}
                  >
                    <Images className="size-4" />
                    Médiathèque
                  </Button>
                  {blocks.length > 0 && (
                    <div className="relative">
                      <Button variant="ghost" size="sm" onClick={() => setSignatureMenu((o) => !o)} aria-expanded={signatureMenu}>
                        <Signature className="size-4" />
                        Signature
                      </Button>
                      {signatureMenu && (
                        <div className="animate-pop absolute bottom-full left-0 z-10 mb-1 flex w-56 flex-col rounded-2xl border border-line bg-surface p-1 shadow-card">
                          {blocks.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              disabled={tab !== "global" && !custom}
                              onClick={() => {
                                write([text.trimEnd(), s.content].filter(Boolean).join("\n\n"));
                                setSignatureMenu(false);
                              }}
                              className="rounded-xl px-3 py-2 text-left text-sm transition hover:bg-muted disabled:opacity-40"
                            >
                              <span className="block font-medium">{s.name}</span>
                              <span className="block truncate text-xs text-sub">{s.content}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="relative">
                    <Button variant="ghost" size="sm" onClick={() => setHashtagMenu((o) => !o)} aria-expanded={hashtagMenu}>
                      <Hash className="size-4" />
                      Hashtags
                    </Button>
                    {hashtagMenu && (
                      <div className="animate-pop absolute bottom-full left-0 z-10 mb-1 flex w-64 flex-col rounded-2xl border border-line bg-surface p-1 shadow-card">
                        {hashtagGroups.length === 0 ? (
                          <p className="px-3 py-2.5 text-[13px] text-sub">
                            Aucun groupe de hashtags.{" "}
                            <Link href="/settings#hashtags" onClick={onClose} className="font-medium text-accent hover:underline">
                              En créer un
                            </Link>
                          </p>
                        ) : (
                          hashtagGroups.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              disabled={tab !== "global" && !custom}
                              onClick={() => {
                                write([text.trimEnd(), g.content].filter(Boolean).join("\n\n"));
                                setHashtagMenu(false);
                              }}
                              className="rounded-xl px-3 py-2 text-left text-sm transition hover:bg-muted disabled:opacity-40"
                            >
                              <span className="block font-medium">{g.name}</span>
                              <span className="block truncate text-xs text-sub">{g.content}</span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
              <div className="ml-auto flex flex-wrap justify-end gap-1.5">
                {chips.length === 0 ? (
                  <span className="px-2 font-mono text-xs text-faint">{countChars(content)}</span>
                ) : (
                  chips.map((x) => (
                    <span
                      key={x.custom ? x.channel.id : x.meta.id}
                      className={cn(
                        "flex h-7 items-center gap-1.5 rounded-full px-2 font-mono text-xs tabular-nums",
                        x.over > 0 ? "bg-bad-soft font-semibold text-bad" : "text-sub",
                      )}
                      title={`${x.custom ? x.channel.name : x.meta.name} : ${x.meta.maxLength} caractères maximum`}
                    >
                      <ProviderDot provider={x.meta.id} size={14} />
                      {x.over > 0 ? `−${x.over}` : `${x.length}/${x.meta.maxLength}`}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Suite du fil */}
          {thread.map((part, i) => {
            const over = partLimit !== null ? countChars(part) - partLimit : 0;
            return (
              <div key={i} className="flex gap-2.5 pl-3">
                <div className="flex w-4 flex-col items-center">
                  <span className="w-px flex-1 bg-line" />
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-muted font-mono text-[11px] text-sub">
                    {i + 2}
                  </span>
                  <span className="w-px flex-1 bg-line" />
                </div>
                <div className={cn("flex flex-1 items-start rounded-2xl border bg-bg", over > 0 ? "border-bad" : "border-line")}>
                  <textarea
                    readOnly={locked}
                    value={part}
                    onChange={(e) => setThread((t) => t.map((x, j) => (j === i ? e.target.value : x)))}
                    placeholder={partLabel === "commentaire" ? "Commentaire sous le post…" : "Suite du fil…"}
                    rows={2}
                    aria-label={`Partie ${i + 2} du fil`}
                    className="min-h-[60px] flex-1 resize-none bg-transparent px-4 py-3 text-sm leading-relaxed outline-none placeholder:text-faint"
                  />
                  <div className="flex flex-col items-end gap-1 p-1.5">
                    {!locked && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label={`Retirer la partie ${i + 2}`}
                        onClick={() => setThread((t) => t.filter((_, j) => j !== i))}
                      >
                        <X className="size-3.5" />
                      </Button>
                    )}
                    {over > 0 && <span className="px-1 font-mono text-xs font-semibold text-bad">−{over}</span>}
                  </div>
                </div>
              </div>
            );
          })}
          {thread.length > 0 && unthreadable.length > 0 && (
            <p className="pl-3 text-[13px] text-sub">
              La suite ne sera pas publiée sur {unthreadable.join(", ")} : seul le premier post y partira.
            </p>
          )}

          {!locked && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setThread((t) => [...t, ""])}>
                <ListPlus className="size-4" />
                {partLabel === "commentaire" ? "Ajouter un commentaire" : "Ajouter une suite"}
              </Button>
              <label className="flex h-8 items-center gap-1.5 rounded-full pl-3 pr-1 text-[13px] font-medium text-sub hover:bg-muted">
                <Repeat className="size-4" />
                <span className="sr-only">Répétition</span>
                <select
                  value={repeatDays ?? 0}
                  onChange={(e) => setRepeatDays(Number(e.target.value) || null)}
                  className={cn("bg-transparent outline-none", repeatDays ? "text-accent" : "text-sub")}
                >
                  <option value={0}>Ne pas répéter</option>
                  {REPEAT_OPTIONS.map((o) => (
                    <option key={o.days} value={o.days}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {/* Tags */}
          {(!locked || tagIds.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {tags
                .filter((t) => !locked || tagIds.includes(t.id))
                .map((t) => {
                  const on = tagIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={locked}
                      aria-pressed={on}
                      onClick={() => setTagIds((ids) => (on ? ids.filter((x) => x !== t.id) : [...ids, t.id]))}
                      className={cn(
                        "flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition",
                        on ? "border-transparent text-fg" : "border-line text-sub hover:text-fg",
                      )}
                      style={on ? { background: `color-mix(in srgb, ${t.color} 22%, transparent)` } : undefined}
                    >
                      <span className="size-2 rounded-full" style={{ background: t.color }} />
                      {t.name}
                    </button>
                  );
                })}
              {!locked && (
                <input
                  value={newTag}
                  maxLength={24}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void addTag();
                    }
                  }}
                  onBlur={() => void addTag()}
                  placeholder="+ Tag"
                  aria-label="Nouveau tag"
                  className="h-7 w-24 rounded-full border border-dashed border-line bg-transparent px-2.5 text-xs outline-none placeholder:text-faint focus:border-faint"
                />
              )}
            </div>
          )}

          {(wantsTitle || wantsVisibility) && (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              {wantsTitle && (
                <label className="flex flex-col gap-1.5 text-xs font-medium text-sub">
                  Titre de la vidéo
                  <input
                    readOnly={locked}
                    maxLength={100}
                    value={settings.title ?? ""}
                    onChange={(e) => setSettings((s) => ({ ...s, title: e.target.value }))}
                    placeholder="Le titre affiché sur YouTube"
                    className="h-10 rounded-full border border-line bg-bg px-4 text-sm font-normal text-fg outline-none placeholder:text-faint focus:border-faint"
                  />
                </label>
              )}
              {wantsVisibility && (
                <label className="flex flex-col gap-1.5 text-xs font-medium text-sub">
                  Visibilité
                  <select
                    disabled={locked}
                    value={settings.visibility ?? "public"}
                    onChange={(e) => setSettings((s) => ({ ...s, visibility: e.target.value as Visibility }))}
                    className="h-10 rounded-full border border-line bg-bg px-3.5 text-sm font-normal text-fg outline-none focus:border-faint"
                  >
                    {VISIBILITY.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}

          {!locked && missing.length > 0 && (
            <ul className="flex flex-col gap-0.5 rounded-2xl bg-warn-soft px-4 py-2.5 text-sm text-warn">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}

          {post && post.targets.some((t) => t.error || t.url) && (
            <ul className="flex flex-col gap-1.5">
              {post.targets.map((t) => {
                const c = channels.find((x) => x.id === t.channelId);
                if (!c || (!t.error && !t.url && t.status !== "PUBLISHED")) return null;
                return (
                  <li key={t.id} className="flex items-start gap-2.5 rounded-2xl bg-muted/60 px-3 py-2 text-sm">
                    <ChannelAvatar channel={c} size={24} />
                    <div className="min-w-0 flex-1">
                      <span className="font-medium">{c.name}</span>
                      {t.status === "FAILED" ? <p className="text-bad">{t.error}</p> : <p className="text-ok">Publié</p>}
                    </div>
                    {t.url && (
                      <a
                        href={t.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex shrink-0 items-center gap-1 pt-0.5 text-[13px] font-medium text-sub hover:text-fg"
                      >
                        Voir <ExternalLink className="size-3.5" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {post && post.comments.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-medium text-sub">Retours reçus sur le lien d'aperçu</p>
              {post.comments.map((c) => (
                <div key={c.id} className="rounded-2xl bg-muted/60 px-3 py-2 text-sm">
                  <span className="font-medium">{c.author}</span>
                  <p className="whitespace-pre-wrap break-words text-sub">{c.content}</p>
                </div>
              ))}
            </div>
          )}

          {error && (
            <p role="alert" className="flex items-center gap-2 rounded-2xl bg-bad-soft px-4 py-2.5 text-sm font-medium text-bad">
              <TriangleAlert className="size-4 shrink-0" />
              {error}
            </p>
          )}
        </div>

        {/* Aperçu ou médiathèque */}
        <div className="flex min-h-0 flex-col gap-3 border-t border-line bg-bg p-6 md:overflow-y-auto md:border-l md:border-t-0">
          {side === "library" ? (
            <>
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-sub">Médiathèque</p>
                <Button variant="ghost" size="sm" onClick={() => setSide("preview")}>
                  Voir l'aperçu
                </Button>
              </div>
              {library === null ? (
                <div className="grid flex-1 place-items-center py-12 text-sub">
                  <LoaderCircle className="size-5 animate-spin" />
                </div>
              ) : library.length === 0 ? (
                <p className="rounded-3xl border border-dashed border-line px-6 py-12 text-center text-sm text-sub">
                  Ta médiathèque est vide. Les fichiers que tu importes s'y rangent tout seuls.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {library.map((m) => {
                    const on = media.some((x) => x.id === m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => pick(m)}
                        aria-pressed={on}
                        title={m.name}
                        className={cn(
                          "relative aspect-square overflow-hidden rounded-2xl border-2 transition",
                          on ? "border-accent" : "border-transparent hover:border-line",
                        )}
                      >
                        <MediaThumb media={m} className="size-full bg-muted object-cover" />
                        {on && (
                          <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-accent text-white">
                            <Check className="size-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <>
              <p className="text-xs font-medium text-sub">
                Aperçu{previewChannel ? ` · ${previewChannel.name}` : ""}
              </p>
              <PostPreview
                channel={previewChannel}
                content={previewChannel ? effective(previewChannel) : content}
                media={media}
                title={settings.title}
                thread={previewChannel && providerMeta(previewChannel.provider).thread ? thread : []}
              />
            </>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 sm:px-6">
        {post && (
          <Button
            variant="danger"
            size="icon"
            aria-label="Supprimer le post"
            disabled={working || post.status === "PUBLISHING"}
            onClick={() => run("delete", () => deletePost(post.id))}
          >
            {busy === "delete" ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
          </Button>
        )}

        {post && (
          <Button variant="ghost" size="sm" disabled={working} onClick={share}>
            <Link2 className="size-4" />
            Lien d'aperçu
          </Button>
        )}

        {locked ? (
          <div className="ml-auto flex gap-2">
            {post?.status === "PARTIAL" && (
              <Button variant="soft" disabled={working} onClick={() => run("retry", () => retryPost(post.id))}>
                {busy === "retry" ? <LoaderCircle className="size-4 animate-spin" /> : <RotateCw className="size-4" />}
                Réessayer les échecs
              </Button>
            )}
            <Button
              variant="solid"
              onClick={() => openComposer({ seed: { content, media, settings, channelIds: selected } })}
            >
              <Copy className="size-4" />
              Dupliquer
            </Button>
          </div>
        ) : (
          <>
            <label className="ml-auto flex h-10 items-center gap-2 rounded-full border border-line bg-surface pl-3.5 pr-2 text-sm focus-within:border-faint">
              <CalendarClock className="size-4 text-sub" />
              <span className="sr-only">Date de publication</span>
              <input
                type="datetime-local"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                className="bg-transparent font-medium tabular-nums outline-none"
              />
            </label>
            <Button variant="ghost" disabled={working} onClick={() => submit("draft")}>
              {busy === "draft" && <LoaderCircle className="size-4 animate-spin" />}
              Brouillon
            </Button>
            <Button variant="soft" disabled={working || tooLong || missing.length > 0} onClick={() => submit("now")}>
              {busy === "now" ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
              Publier maintenant
            </Button>
            <Button variant="primary" disabled={working || tooLong || missing.length > 0} onClick={() => submit("schedule")}>
              {busy === "schedule" && <LoaderCircle className="size-4 animate-spin" />}
              Programmer
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition",
        active ? "bg-surface text-fg shadow-sm ring-1 ring-line" : "text-sub hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}

// ───────── Aperçu ─────────

function splitAt(text: string, max: number): [string, string] {
  let n = 0;
  let cut = text.length;
  for (const s of new Intl.Segmenter().segment(text)) {
    if (n === max) {
      cut = s.index;
      break;
    }
    n++;
  }
  return [text.slice(0, cut), text.slice(cut)];
}

function Rich({ text, color }: { text: string; color: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+|(?<![\p{L}\p{N}_])#[\p{L}\p{N}_]+)/gu);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <span key={i} style={{ color }}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

function PostPreview({
  channel,
  content,
  media,
  title: rawTitle,
  thread = [],
}: {
  channel?: ChannelDTO;
  content: string;
  media: MediaDTO[];
  title?: string;
  thread?: string[];
}) {
  if (!channel) {
    return (
      <div className="grid flex-1 place-items-center rounded-3xl border border-dashed border-line px-6 py-12 text-center text-sm text-sub">
        Choisis un canal pour voir ton post tel qu'il apparaîtra.
      </div>
    );
  }
  const meta = providerMeta(channel.provider);
  const [fits, overflow] = splitAt(content.trim(), meta.maxLength);
  const title = meta.options?.includes("title") ? rawTitle : undefined;

  return (
    <div className="rounded-3xl border border-line bg-surface p-4 shadow-card">
      <div className="flex items-center gap-2.5">
        <ChannelAvatar channel={channel} size={38} />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold">{channel.name}</p>
          <p className="truncate text-xs text-sub">{channel.handle} · maintenant</p>
        </div>
      </div>
      {title && <p className="pt-3 text-[15px] font-semibold leading-snug">{title}</p>}
      {fits ? (
        <p className="whitespace-pre-wrap break-words pt-3 text-sm leading-relaxed">
          <Rich text={fits} color={meta.color} />
          {overflow && <mark className="rounded bg-bad-soft text-bad">{overflow}</mark>}
        </p>
      ) : (
        <p className="pt-3 text-sm text-faint">Ton texte apparaîtra ici.</p>
      )}
      {media.length > 0 && (
        <div className={cn("mt-3 grid gap-1 overflow-hidden rounded-2xl", media.length > 1 && "grid-cols-2")}>
          {media.map((m, i) => (
            <MediaThumb
              key={m.id}
              media={m}
              className={cn(
                "w-full bg-muted object-cover",
                media.length === 1 ? "max-h-80" : "aspect-square",
                media.length === 3 && i === 0 && "col-span-2 aspect-[2/1]",
              )}
            />
          ))}
        </div>
      )}
      {thread
        .filter((part) => part.trim())
        .map((part, i) => (
          <p key={i} className="mt-3 whitespace-pre-wrap break-words border-l-2 border-line pl-3 text-sm leading-relaxed text-sub">
            {part.trim()}
          </p>
        ))}
      <p className="pt-3 text-xs text-faint">
        Aperçu indicatif · {meta.name} · {meta.maxLength} caractères max
      </p>
    </div>
  );
}
