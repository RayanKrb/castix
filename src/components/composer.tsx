"use client";

import { CalendarClock, Copy, ExternalLink, ImagePlus, LoaderCircle, RotateCw, Send, Trash2, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { deletePost, retryPost, savePost } from "@/lib/actions";
import { countChars, providerMeta } from "@/lib/providers/meta";
import type { ChannelDTO, MediaDTO, PostSettings, Visibility } from "@/lib/types";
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
  const { channels, report, toast, openComposer } = useApp();
  const router = useRouter();
  const post = init.post;
  const locked = !!post && ["PUBLISHED", "PARTIAL", "PUBLISHING"].includes(post.status);

  const [content, setContent] = useState(post?.content ?? init.seed?.content ?? "");
  const [media, setMedia] = useState<MediaDTO[]>(post?.media ?? init.seed?.media ?? []);
  const [settings, setSettings] = useState<PostSettings>(post?.settings ?? init.seed?.settings ?? {});
  const [selected, setSelected] = useState<string[]>(() => {
    const known = new Set(channels.map((c) => c.id));
    const from = post?.targets.map((t) => t.channelId) ?? init.seed?.channelIds;
    if (from) return from.filter((id) => known.has(id));
    return channels.length === 1 ? [channels[0].id] : [];
  });
  const [when, setWhen] = useState(() =>
    toLocalInput(post?.scheduledAt && !locked ? new Date(post.scheduledAt) : (init.date ?? nextHour())),
  );
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const chosen = channels.filter((c) => selected.includes(c.id));
  const length = useMemo(() => countChars(content), [content]);
  const limits = useMemo(() => {
    const seen = new Map<string, ReturnType<typeof providerMeta>>();
    for (const c of chosen) seen.set(c.provider, providerMeta(c.provider));
    return [...seen.values()].sort((a, b) => a.maxLength - b.maxLength);
  }, [chosen]);
  const tooLong = limits.some((l) => length > l.maxLength);
  const wantsTitle = limits.some((l) => l.options?.includes("title"));
  const wantsVisibility = limits.some((l) => l.options?.includes("visibility"));
  const hasVideo = media.some(isVideo);
  // Ce que les canaux choisis exigent et que le post n'a pas encore.
  const missing = limits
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
  const previewChannel = chosen.find((c) => c.id === preview) ?? chosen[0];

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function addFiles(files: File[]) {
    let current = media;
    for (const file of files) {
      if (current.some(isVideo) || (isVideo(file) && current.length > 0)) {
        toast("Une vidéo doit être le seul média du post.", true);
        break;
      }
      if (current.length >= MAX_MEDIA) {
        toast(`${MAX_MEDIA} images maximum par post.`, true);
        break;
      }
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
        }
      } catch {
        toast("L'envoi du fichier a échoué.", true);
      } finally {
        setUploading((n) => n - 1);
      }
    }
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

  function duplicate() {
    openComposer({ seed: { content, media, settings, channelIds: selected } });
  }

  const working = busy !== null || uploading > 0;

  return (
    <Modal onClose={onClose} label={post ? "Modifier le post" : "Nouveau post"} className="sm:max-w-[980px]">
      <div className="flex items-center justify-between border-b border-line py-3 pl-6 pr-3">
        <div className="flex items-center gap-3">
          <h2 className="text-[17px] font-semibold tracking-tight">
            {locked ? "Détails du post" : post ? "Modifier le post" : "Nouveau post"}
          </h2>
          {post && <StatusBadge status={post.status} />}
        </div>
        <CloseButton onClick={onClose} />
      </div>

      <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[minmax(0,1fr)_360px] md:overflow-hidden">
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
              <p className="pb-2 text-xs font-medium text-sub">Publier sur</p>
              <div className="flex flex-wrap gap-2">
                {channels.map((c) => {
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
            <textarea
              autoFocus={!locked}
              readOnly={locked}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onPaste={(e) => {
                const files = [...e.clipboardData.files].filter((f) => f.type.startsWith("image/"));
                if (files.length && !locked) {
                  e.preventDefault();
                  void addFiles(files);
                }
              }}
              placeholder="Quoi de neuf à diffuser ?"
              className="min-h-[190px] flex-1 resize-none bg-transparent px-5 pt-4 text-[15px] leading-relaxed outline-none placeholder:text-faint"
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

            <div className="flex items-center gap-2 px-3 pb-3 pt-1">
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
                    Image ou vidéo
                  </Button>
                </>
              )}
              <div className="ml-auto flex flex-wrap justify-end gap-1.5">
                {limits.length === 0 ? (
                  <span className="px-2 font-mono text-xs text-faint">{length}</span>
                ) : (
                  limits.map((l) => {
                    const over = length > l.maxLength;
                    return (
                      <span
                        key={l.id}
                        className={cn(
                          "flex h-7 items-center gap-1.5 rounded-full px-2 font-mono text-xs tabular-nums",
                          over ? "bg-bad-soft font-semibold text-bad" : "text-sub",
                        )}
                        title={`${l.name} : ${l.maxLength} caractères maximum`}
                      >
                        <ProviderDot provider={l.id} size={14} />
                        {over ? `−${length - l.maxLength}` : `${length}/${l.maxLength}`}
                      </span>
                    );
                  })
                )}
              </div>
            </div>
          </div>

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
                      {t.status === "FAILED" ? (
                        <p className="text-bad">{t.error}</p>
                      ) : (
                        <p className="text-ok">Publié</p>
                      )}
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

          {error && (
            <p role="alert" className="flex items-center gap-2 rounded-2xl bg-bad-soft px-4 py-2.5 text-sm font-medium text-bad">
              <TriangleAlert className="size-4 shrink-0" />
              {error}
            </p>
          )}
        </div>

        {/* Aperçu */}
        <div className="flex min-h-0 flex-col gap-3 border-t border-line bg-bg p-6 md:overflow-y-auto md:border-l md:border-t-0">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-sub">Aperçu</p>
            {chosen.length > 1 && (
              <div className="flex gap-1">
                {chosen.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setPreview(c.id)}
                    aria-label={`Aperçu ${c.name}`}
                    className={cn(
                      "rounded-full p-0.5 transition",
                      previewChannel?.id === c.id ? "ring-2 ring-accent" : "opacity-50 hover:opacity-100",
                    )}
                  >
                    <ChannelAvatar channel={c} size={22} badge={false} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <PostPreview channel={previewChannel} content={content} media={media} title={settings.title} />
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

        {locked ? (
          <div className="ml-auto flex gap-2">
            {post?.status === "PARTIAL" && (
              <Button variant="soft" disabled={working} onClick={() => run("retry", () => retryPost(post.id))}>
                {busy === "retry" ? <LoaderCircle className="size-4 animate-spin" /> : <RotateCw className="size-4" />}
                Réessayer les échecs
              </Button>
            )}
            <Button variant="solid" onClick={duplicate}>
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
}: {
  channel?: ChannelDTO;
  content: string;
  media: MediaDTO[];
  title?: string;
}) {
  if (!channel) {
    return (
      <div className="grid flex-1 place-items-center rounded-3xl border border-dashed border-line px-6 py-12 text-center text-sm text-sub">
        Choisis un canal pour voir ton post tel qu'il apparaîtra.
      </div>
    );
  }
  const meta = providerMeta(channel.provider);
  const [fits, overflow] = splitAt(content, meta.maxLength);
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
      {content ? (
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
      <p className="pt-3 text-xs text-faint">
        Aperçu indicatif · {meta.name} · {meta.maxLength} caractères max
      </p>
    </div>
  );
}
