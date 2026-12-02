"use client";

import { LoaderCircle, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateChannel } from "@/lib/actions";
import { providerMeta } from "@/lib/providers/meta";
import type { ChannelDTO } from "@/lib/types";
import { useApp } from "./app-context";
import { Button, ChannelAvatar, CloseButton, Modal, cn } from "./ui";

/** Réglages d'un canal : créneaux habituels, client, activation. */
export function ManageChannelDialog({ channel, onClose }: { channel: ChannelDTO; onClose: () => void }) {
  const { customers, report } = useApp();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [slots, setSlots] = useState(channel.slots);
  const [time, setTime] = useState("09:00");
  const [customer, setCustomer] = useState(customers.find((c) => c.id === channel.customerId)?.name ?? "");
  const [disabled, setDisabled] = useState(channel.disabled);
  const [plugRepost, setPlugRepost] = useState(channel.plugRepost ? String(channel.plugRepost) : "");
  const [plugComment, setPlugComment] = useState(channel.plugComment ? String(channel.plugComment) : "");
  const [plugText, setPlugText] = useState(channel.plugCommentText);
  const [busy, setBusy] = useState(false);
  const meta = providerMeta(channel.provider);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const ok = report(
      await updateChannel(channel.id, {
        disabled,
        slots,
        customer,
        plugRepost: Number.parseInt(plugRepost, 10) || null,
        plugComment: Number.parseInt(plugComment, 10) || null,
        plugCommentText: plugText,
      }),
    );
    setBusy(false);
    if (ok) {
      startTransition(() => router.refresh());
      onClose();
    }
  }

  return (
    <Modal onClose={onClose} label={`Gérer ${channel.name}`} className="sm:max-w-[480px]">
      <form onSubmit={save} className="flex flex-col gap-5 overflow-y-auto p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <ChannelAvatar channel={channel} size={40} />
            <h2 className="text-lg font-semibold tracking-tight">{channel.name}</h2>
          </div>
          <CloseButton onClick={onClose} />
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="pb-1 text-sm font-medium">Créneaux horaires</legend>
          <p className="text-[13px] text-sub">
            Les heures où ce canal publie d'habitude. Elles structurent la vue Jour du calendrier ; tu restes libre de
            programmer à n'importe quelle heure.
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {slots.map((s) => (
              <span key={s} className="flex h-8 items-center gap-1 rounded-full bg-muted pl-3 pr-1 font-mono text-[13px] tabular-nums">
                {s}
                <button
                  type="button"
                  aria-label={`Retirer le créneau ${s}`}
                  onClick={() => setSlots((l) => l.filter((x) => x !== s))}
                  className="grid size-6 place-items-center rounded-full text-sub hover:bg-line hover:text-fg"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
            <span className="flex h-8 items-center gap-1 rounded-full border border-dashed border-line pl-3 pr-1">
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                aria-label="Heure du créneau"
                className="bg-transparent font-mono text-[13px] tabular-nums outline-none"
              />
              <button
                type="button"
                aria-label="Ajouter le créneau"
                onClick={() => time && setSlots((l) => (l.includes(time) ? l : [...l, time].sort()))}
                className="grid size-6 place-items-center rounded-full bg-accent text-white"
              >
                <Plus className="size-3.5" />
              </button>
            </span>
          </div>
        </fieldset>

        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Client
          <span className="text-[13px] font-normal text-sub">
            Regroupe les canaux d'un même client pour filtrer le calendrier. Laisse vide si tu n'en as pas besoin.
          </span>
          <input
            list="castix-customers"
            value={customer}
            maxLength={40}
            onChange={(e) => setCustomer(e.target.value)}
            placeholder="Nom du client"
            className="h-11 rounded-full border border-line bg-bg px-4 font-normal outline-none transition placeholder:text-faint focus:border-faint"
          />
          <datalist id="castix-customers">
            {customers.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
        </label>

        {meta.measured && (
          <fieldset className="flex flex-col gap-3">
            <legend className="pb-1 text-sm font-medium">Plugs</legend>
            <p className="text-[13px] text-sub">
              Des réactions automatiques quand un post marche, pendant sa première semaine. Laisse un seuil vide pour
              désactiver.
            </p>
            <label className="flex items-center gap-3 text-sm">
              <span className="flex-1">Republier le post à partir de</span>
              <input
                type="number"
                min={1}
                value={plugRepost}
                onChange={(e) => setPlugRepost(e.target.value)}
                placeholder="—"
                aria-label="Seuil de likes pour republier"
                className="h-10 w-24 rounded-full border border-line bg-bg px-4 text-right font-mono tabular-nums outline-none focus:border-faint"
              />
              <span className="w-10 text-sub">likes</span>
            </label>
            {meta.thread && (
              <>
                <label className="flex items-center gap-3 text-sm">
                  <span className="flex-1">Ajouter un commentaire à partir de</span>
                  <input
                    type="number"
                    min={1}
                    value={plugComment}
                    onChange={(e) => setPlugComment(e.target.value)}
                    placeholder="—"
                    aria-label="Seuil de likes pour commenter"
                    className="h-10 w-24 rounded-full border border-line bg-bg px-4 text-right font-mono tabular-nums outline-none focus:border-faint"
                  />
                  <span className="w-10 text-sub">likes</span>
                </label>
                <textarea
                  value={plugText}
                  maxLength={500}
                  rows={2}
                  onChange={(e) => setPlugText(e.target.value)}
                  placeholder="Le commentaire à ajouter (ex. le lien vers ta vidéo complète)"
                  aria-label="Texte du commentaire automatique"
                  className="resize-none rounded-2xl border border-line bg-bg px-4 py-3 text-sm outline-none transition placeholder:text-faint focus:border-faint"
                />
              </>
            )}
          </fieldset>
        )}

        <label className="flex items-center justify-between gap-4 rounded-2xl bg-muted/60 px-4 py-3">
          <span>
            <span className="block text-sm font-medium">Canal actif</span>
            <span className="block text-[13px] text-sub">Désactivé, il garde son historique mais n'est plus proposé.</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={!disabled}
            onClick={() => setDisabled((d) => !d)}
            className={cn("relative h-6 w-11 shrink-0 rounded-full transition", disabled ? "bg-line" : "bg-accent")}
          >
            <span className={cn("absolute top-0.5 size-5 rounded-full bg-white transition-all", disabled ? "left-0.5" : "left-[22px]")} />
          </button>
        </label>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" disabled={busy}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Enregistrer
          </Button>
        </div>
      </form>
    </Modal>
  );
}
