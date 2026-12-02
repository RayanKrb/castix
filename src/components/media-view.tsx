"use client";

import { LoaderCircle, PenLine, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { deleteMedia } from "@/lib/actions";
import type { MediaDTO } from "@/lib/types";
import { useApp } from "./app-context";
import { Button, MediaThumb, cn } from "./ui";

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/quicktime,video/webm";

function weight(bytes: number) {
  return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

export function MediaView({ media }: { media: MediaDTO[] }) {
  const { report, toast, openComposer } = useApp();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function upload(files: File[]) {
    for (const file of files) {
      setUploading((n) => n + 1);
      try {
        const body = new FormData();
        body.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body });
        if (!res.ok) toast((await res.json()).error ?? "L'envoi du fichier a échoué.", true);
      } catch {
        toast("L'envoi du fichier a échoué.", true);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    startTransition(() => router.refresh());
  }

  async function remove(id: string) {
    setBusy(id);
    report(await deleteMedia(id));
    setBusy(null);
    startTransition(() => router.refresh());
  }

  return (
    <div
      className="mx-auto flex max-w-[1100px] flex-col gap-5"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void upload([...e.dataTransfer.files]);
      }}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Médiathèque</h1>
          <p className="text-sm text-sub">Tes images et vidéos, prêtes à être réutilisées dans un post.</p>
        </div>
        <input
          ref={input}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(e) => {
            void upload([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
        <Button variant="primary" disabled={uploading > 0} onClick={() => input.current?.click()}>
          {uploading > 0 ? <LoaderCircle className="size-4 animate-spin" /> : <Upload className="size-4" />}
          Importer
        </Button>
      </div>

      {media.length === 0 && uploading === 0 ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className={cn(
            "grid place-items-center gap-2 rounded-3xl border border-dashed px-6 py-24 text-center transition",
            dragging ? "border-accent bg-accent-soft" : "border-line hover:border-faint",
          )}
        >
          <span className="text-lg font-semibold">Dépose tes fichiers ici</span>
          <span className="max-w-sm text-sm text-sub">
            Images PNG, JPG, WebP, GIF jusqu'à 8 Mo. Vidéos MP4, MOV, WebM jusqu'à 512 Mo.
          </span>
        </button>
      ) : (
        <ul
          className={cn(
            "grid grid-cols-2 gap-3 rounded-3xl sm:grid-cols-3 lg:grid-cols-5",
            dragging && "outline-dashed outline-2 outline-offset-8 outline-accent",
          )}
        >
          {media.map((m) => (
            <li key={m.id} className="group overflow-hidden rounded-3xl border border-line bg-surface">
              <div className="relative aspect-square">
                <MediaThumb media={m} className="size-full bg-muted object-cover" />
                <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1 opacity-0 transition focus-within:opacity-100 group-hover:opacity-100">
                  <Button
                    variant="solid"
                    size="sm"
                    onClick={() => openComposer({ seed: { content: "", media: [m], channelIds: [] } })}
                  >
                    <PenLine className="size-3.5" />
                    Utiliser
                  </Button>
                  <Button
                    variant="solid"
                    size="icon"
                    className="size-8"
                    aria-label={`Supprimer ${m.name}`}
                    disabled={busy !== null}
                    onClick={() => remove(m.id)}
                  >
                    {busy === m.id ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                  </Button>
                </div>
              </div>
              <div className="px-3 py-2.5 leading-tight">
                <p className="truncate text-[13px] font-medium" title={m.name}>
                  {m.name}
                </p>
                <p className="text-xs text-sub">
                  {m.mime.startsWith("video/") ? "Vidéo" : "Image"} · {weight(m.size)}
                </p>
              </div>
            </li>
          ))}
          {uploading > 0 && (
            <li className="grid aspect-square place-items-center rounded-3xl border border-dashed border-line text-sub">
              <LoaderCircle className="size-6 animate-spin" />
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
