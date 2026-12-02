"use client";

import { LoaderCircle, Plus, Star, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteSet, deleteSignature, deleteTag, saveSet, saveSignature } from "@/lib/actions";
import type { Result } from "@/lib/actions";
import { useApp } from "./app-context";
import { Button, ChannelAvatar, cn } from "./ui";

const INPUT =
  "h-10 rounded-full border border-line bg-bg px-4 text-sm outline-none transition placeholder:text-faint focus:border-faint";

export function SettingsView({ top, children }: { top?: React.ReactNode; children?: React.ReactNode }) {
  const { channels, signatures: allBlocks, sets, tags, report } = useApp();
  const signatures = allBlocks.filter((s) => s.kind === "signature");
  const hashtagGroups = allBlocks.filter((s) => s.kind === "hashtags");
  const [hashName, setHashName] = useState("");
  const [hashContent, setHashContent] = useState("");
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);

  // Formulaire de signature
  const [sigName, setSigName] = useState("");
  const [sigContent, setSigContent] = useState("");
  const [sigDefault, setSigDefault] = useState(false);
  // Formulaire de set
  const [setName, setSetName] = useState("");
  const [setChannels, setSetChannels] = useState<string[]>([]);

  async function run(key: string, action: () => Promise<Result>, after?: () => void) {
    setBusy(key);
    const ok = report(await action());
    setBusy(null);
    if (ok) {
      after?.();
      startTransition(() => router.refresh());
    }
  }

  return (
    <div className="mx-auto flex max-w-[920px] flex-col gap-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Réglages</h1>
        <p className="text-sm text-sub">Ton compte, ton équipe et ce qui t'évite de refaire les mêmes gestes.</p>
      </div>

      {top}

      {/* Signatures */}
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Signatures</h2>
          <p className="text-sm text-sub">
            Un bloc de texte à ajouter en fin de post : appel à l'action, lien, mention. La signature par défaut est
            placée d'office dans chaque nouveau post.
          </p>
        </div>

        {signatures.length > 0 && (
          <ul className="flex flex-col gap-2">
            {signatures.map((s) => (
              <li key={s.id} className="flex items-start gap-3 rounded-3xl border border-line bg-surface p-4">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-semibold">
                    {s.name}
                    {s.isDefault && (
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">Par défaut</span>
                    )}
                  </p>
                  <p className="whitespace-pre-wrap break-words pt-1 text-sm text-sub">{s.content}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => run(`sd-${s.id}`, () => saveSignature({ ...s, isDefault: !s.isDefault }))}
                >
                  <Star className={cn("size-3.5", s.isDefault && "fill-current text-accent")} />
                  {s.isDefault ? "Retirer" : "Par défaut"}
                </Button>
                <Button
                  variant="danger"
                  size="icon"
                  className="size-8"
                  aria-label={`Supprimer la signature ${s.name}`}
                  disabled={busy !== null}
                  onClick={() => run(`sx-${s.id}`, () => deleteSignature(s.id))}
                >
                  {busy === `sx-${s.id}` ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form
          className="flex flex-col gap-3 rounded-3xl border border-dashed border-line p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              "sig",
              () => saveSignature({ name: sigName, content: sigContent, isDefault: sigDefault }),
              () => {
                setSigName("");
                setSigContent("");
                setSigDefault(false);
              },
            );
          }}
        >
          <input
            required
            value={sigName}
            onChange={(e) => setSigName(e.target.value)}
            placeholder="Nom (ex. Newsletter)"
            aria-label="Nom de la signature"
            className={INPUT}
          />
          <textarea
            required
            value={sigContent}
            onChange={(e) => setSigContent(e.target.value)}
            placeholder="Abonne-toi à la newsletter : https://…"
            aria-label="Contenu de la signature"
            rows={3}
            className="resize-none rounded-2xl border border-line bg-bg px-4 py-3 text-sm outline-none transition placeholder:text-faint focus:border-faint"
          />
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-sub">
              <input
                type="checkbox"
                checked={sigDefault}
                onChange={(e) => setSigDefault(e.target.checked)}
                className="size-4 accent-(--accent)"
              />
              Ajouter d'office aux nouveaux posts
            </label>
            <Button type="submit" variant="primary" disabled={busy !== null}>
              {busy === "sig" ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Ajouter la signature
            </Button>
          </div>
        </form>
      </section>

      {/* Groupes de hashtags */}
      <section id="hashtags" className="flex scroll-mt-8 flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Groupes de hashtags</h2>
          <p className="text-sm text-sub">
            Tes séries de hashtags habituelles, à insérer en un clic depuis le bouton « Hashtags » de l'éditeur.
          </p>
        </div>

        {hashtagGroups.length > 0 && (
          <ul className="flex flex-col gap-2">
            {hashtagGroups.map((g) => (
              <li key={g.id} className="flex items-start gap-3 rounded-3xl border border-line bg-surface p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{g.name}</p>
                  <p className="break-words pt-1 text-sm text-accent">{g.content}</p>
                </div>
                <Button
                  variant="danger"
                  size="icon"
                  className="size-8"
                  aria-label={`Supprimer le groupe ${g.name}`}
                  disabled={busy !== null}
                  onClick={() => run(`hx-${g.id}`, () => deleteSignature(g.id))}
                >
                  {busy === `hx-${g.id}` ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form
          className="flex flex-col gap-3 rounded-3xl border border-dashed border-line p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              "hash",
              () => saveSignature({ name: hashName, content: hashContent, isDefault: false, kind: "hashtags" }),
              () => {
                setHashName("");
                setHashContent("");
              },
            );
          }}
        >
          <input
            required
            value={hashName}
            onChange={(e) => setHashName(e.target.value)}
            placeholder="Nom (ex. Montage vidéo)"
            aria-label="Nom du groupe de hashtags"
            className={INPUT}
          />
          <textarea
            required
            value={hashContent}
            onChange={(e) => setHashContent(e.target.value)}
            placeholder="Colle ou tape tes hashtags : montage, edit, #capcut, davinci…"
            aria-label="Hashtags du groupe"
            rows={2}
            className="resize-none rounded-2xl border border-line bg-bg px-4 py-3 text-sm outline-none transition placeholder:text-faint focus:border-faint"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-faint">Le # est ajouté tout seul, les doublons sont retirés.</span>
            <Button type="submit" variant="primary" disabled={busy !== null}>
              {busy === "hash" ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Ajouter le groupe
            </Button>
          </div>
        </form>
      </section>

      {/* Tags */}
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Tags</h2>
          <p className="text-sm text-sub">
            Des étiquettes de couleur pour classer tes posts. Tu les crées directement dans l'éditeur ; ici, tu fais le
            ménage.
          </p>
        </div>
        {tags.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line px-5 py-6 text-sm text-sub">Aucun tag pour l'instant.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {tags.map((t) => (
              <span
                key={t.id}
                className="flex h-8 items-center gap-2 rounded-full pl-3 pr-1 text-sm font-medium"
                style={{ background: `color-mix(in srgb, ${t.color} 22%, transparent)` }}
              >
                <span className="size-2 rounded-full" style={{ background: t.color }} />
                {t.name}
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6"
                  aria-label={`Supprimer le tag ${t.name}`}
                  disabled={busy !== null}
                  onClick={() => run(`tx-${t.id}`, () => deleteTag(t.id))}
                >
                  <Trash2 className="size-3" />
                </Button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Sets */}
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Sets de canaux</h2>
          <p className="text-sm text-sub">
            Une sélection de canaux enregistrée : un clic dans l'éditeur et ils sont tous cochés. Pratique par client
            ou par type de contenu.
          </p>
        </div>

        {sets.length > 0 && (
          <ul className="grid gap-2 sm:grid-cols-2">
            {sets.map((s) => {
              const members = s.channelIds.map((id) => channels.find((c) => c.id === id)).filter((c) => !!c);
              return (
                <li key={s.id} className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{s.name}</p>
                    <div className="flex items-center gap-2 pt-1.5">
                      <span className="flex -space-x-1.5">
                        {members.slice(0, 6).map((c) => (
                          <ChannelAvatar key={c.id} channel={c} size={24} badge={false} className="rounded-full ring-2 ring-surface" />
                        ))}
                      </span>
                      <span className="text-xs text-sub">
                        {members.length} canal{members.length > 1 ? "x" : ""}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="danger"
                    size="icon"
                    className="size-8"
                    aria-label={`Supprimer le set ${s.name}`}
                    disabled={busy !== null}
                    onClick={() => run(`cx-${s.id}`, () => deleteSet(s.id))}
                  >
                    {busy === `cx-${s.id}` ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        {channels.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line px-5 py-6 text-sm text-sub">
            Connecte d'abord des canaux pour pouvoir créer un set.
          </p>
        ) : (
          <form
            className="flex flex-col gap-3 rounded-3xl border border-dashed border-line p-4"
            onSubmit={(e) => {
              e.preventDefault();
              void run(
                "set",
                () => saveSet({ name: setName, channelIds: setChannels }),
                () => {
                  setSetName("");
                  setSetChannels([]);
                },
              );
            }}
          >
            <input
              required
              value={setName}
              onChange={(e) => setSetName(e.target.value)}
              placeholder="Nom (ex. Tous mes réseaux vidéo)"
              aria-label="Nom du set"
              className={INPUT}
            />
            <div className="flex flex-wrap gap-2">
              {channels.map((c) => {
                const on = setChannels.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSetChannels((l) => (on ? l.filter((x) => x !== c.id) : [...l, c.id]))}
                    className={cn(
                      "flex items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-sm font-medium transition",
                      on ? "border-accent bg-accent-soft text-fg" : "border-line text-sub hover:text-fg",
                    )}
                  >
                    <ChannelAvatar channel={c} size={26} />
                    <span className="max-w-[140px] truncate">{c.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" disabled={busy !== null}>
                {busy === "set" ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
                Créer le set
              </Button>
            </div>
          </form>
        )}
      </section>

      {children}
    </div>
  );
}
