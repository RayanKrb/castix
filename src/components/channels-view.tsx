"use client";

import { Check, Copy, ExternalLink, KeyRound, LoaderCircle, Lock, Plus, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { connectChannel, deleteChannel, saveProviderApp } from "@/lib/actions";
import { PROVIDERS, type ProviderMeta, UPCOMING, providerMeta } from "@/lib/providers/meta";
import type { ChannelDTO } from "@/lib/types";
import { useApp } from "./app-context";
import { ManageChannelDialog } from "./manage-channel";
import { Button, ChannelAvatar, CloseButton, LogoLoader, Modal, ProviderDot, ProviderLogo, cn } from "./ui";

const INPUT =
  "h-11 rounded-full border border-line bg-bg px-4 font-normal outline-none transition placeholder:text-faint focus:border-faint";

export function ChannelsView({
  configured,
  flash,
}: {
  configured: string[];
  flash: { connected?: string; error?: string };
}) {
  const { channels, customers, me, report, toast } = useApp();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [connecting, setConnecting] = useState<ProviderMeta | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState<string | null>(null);
  const [managing, setManaging] = useState<ChannelDTO | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // Retour d'une connexion OAuth : on affiche le résultat puis on nettoie l'adresse.
  const flashed = useRef(false);
  useEffect(() => {
    if (flashed.current || (!flash.connected && !flash.error)) return;
    flashed.current = true;
    if (flash.error) toast(flash.error, true);
    else if (flash.connected) toast(flash.connected);
    router.replace("/channels");
  }, [flash, toast, router]);

  const admin = me.role === "OWNER" || me.role === "ADMIN";

  // Retour arrière depuis la page du réseau : le navigateur ressort la page telle quelle, écran d'attente compris.
  useEffect(() => {
    const reset = () => setRedirecting(null);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  /**
   * Réseau OAuth déjà activé sur la plateforme : un clic envoie directement chez le réseau, comme un
   * utilisateur s'y attend. Les clés d'application ne se règlent qu'une fois, par un administrateur.
   */
  function connect(p: ProviderMeta) {
    if (!p.oauth) return setConnecting(p);
    if (configured.includes(p.id)) {
      setRedirecting(p.name);
      window.location.href = `/api/oauth/${p.id}/start`;
      return;
    }
    if (admin) return setConnecting(p);
    toast(`${p.name} n'est pas encore activé sur cet espace. Demande à un administrateur de le configurer.`, true);
  }

  async function disconnect(id: string) {
    setBusy(id);
    report(await deleteChannel(id));
    setBusy(null);
    setConfirm(null);
    startTransition(() => router.refresh());
  }

  return (
    <div className="mx-auto flex max-w-[920px] flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Canaux</h1>
        <p className="text-sm text-sub">Les comptes sur lesquels Castix publie pour toi.</p>
      </div>

      {channels.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xs font-medium text-sub">Connectés</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {channels.map((c) => (
              <li
                key={c.id}
                className={cn("flex items-center gap-3 rounded-3xl border border-line bg-surface p-3.5", c.disabled && "opacity-60")}
              >
                <ChannelAvatar channel={c} size={44} />
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate font-semibold">{c.name}</p>
                  <p className="truncate text-[13px] text-sub">
                    {providerMeta(c.provider).name} · {c.handle}
                  </p>
                  {(c.disabled || c.customerId || c.slots.length > 0) && (
                    <p className="flex flex-wrap gap-1 pt-1.5 text-xs">
                      {c.disabled && <span className="rounded-full bg-warn-soft px-2 py-0.5 font-medium text-warn">Désactivé</span>}
                      {c.customerId && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-sub">
                          {customers.find((x) => x.id === c.customerId)?.name}
                        </span>
                      )}
                      {c.slots.length > 0 && (
                        <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-sub">{c.slots.join(" · ")}</span>
                      )}
                    </p>
                  )}
                </div>
                {confirm === c.id ? (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setConfirm(null)}>
                      Annuler
                    </Button>
                    <Button variant="danger" size="sm" disabled={busy === c.id} onClick={() => disconnect(c.id)}>
                      {busy === c.id && <LoaderCircle className="size-3.5 animate-spin" />}
                      Confirmer
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-0.5">
                    <Button variant="soft" size="sm" onClick={() => setManaging(c)}>
                      Gérer
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirm(c.id)}>
                      Déconnecter
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-medium text-sub">Ajouter un canal</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PROVIDERS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => connect(p)}
              className="group flex flex-col items-start gap-6 rounded-3xl border border-line bg-surface p-4 text-left transition hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className="flex w-full items-center justify-between">
                <ProviderDot provider={p.id} size={40} />
                <span className="grid size-8 place-items-center rounded-full bg-muted text-sub transition group-hover:bg-accent group-hover:text-white">
                  <Plus className="size-4" />
                </span>
              </span>
              <span>
                <span className="flex items-center gap-2 font-semibold">
                  {p.name}
                  {p.oauth && !configured.includes(p.id) && admin && (
                    <span className="whitespace-nowrap rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-medium text-warn">À activer</span>
                  )}
                </span>
                <span className="block text-[13px] text-sub">
                  {p.media.requires === "video" ? "Vidéo" : p.media.video ? "Texte, images, vidéo" : "Texte et images"}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-medium text-sub">Bientôt</h2>
        <div className="flex flex-wrap gap-1.5">
          {UPCOMING.map((name) => (
            <span
              key={name}
              className="flex h-8 items-center gap-2 rounded-full border border-dashed border-line px-3 text-[13px] text-sub"
            >
              <ProviderLogo provider={name.toLowerCase()} size={13} />
              {name}
            </span>
          ))}
        </div>
      </section>

      {redirecting && (
        <div className="animate-fade fixed inset-0 z-50 grid place-items-center bg-bg/85 backdrop-blur-md">
          <LogoLoader size={88} label={`Ouverture de ${redirecting}…`} />
        </div>
      )}

      {managing && <ManageChannelDialog channel={managing} onClose={() => setManaging(null)} />}

      {connecting &&
        (connecting.oauth ? (
          <OAuthDialog
            provider={connecting}
            configured={configured.includes(connecting.id)}
            onClose={() => setConnecting(null)}
          />
        ) : (
          <ConnectDialog provider={connecting} onClose={() => setConnecting(null)} />
        ))}
    </div>
  );
}

function DialogHeader({ provider, onClose }: { provider: ProviderMeta; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between">
      <div className="flex items-center gap-3">
        <ProviderDot provider={provider.id} size={40} />
        <h2 className="text-lg font-semibold tracking-tight">
          {provider.oauth ? "Activer" : "Connecter"} {provider.name}
        </h2>
      </div>
      <CloseButton onClick={onClose} />
    </div>
  );
}

function Help({ provider }: { provider: ProviderMeta }) {
  return (
    <p className="rounded-2xl bg-muted/70 px-4 py-3 text-[13px] leading-relaxed text-sub">
      {provider.help}
      {provider.helpUrl && (
        <a
          href={provider.helpUrl}
          target="_blank"
          rel="noreferrer"
          className="ml-1 inline-flex items-center gap-1 font-medium text-fg hover:underline"
        >
          Ouvrir <ExternalLink className="size-3" />
        </a>
      )}
    </p>
  );
}

function ErrorLine({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-2xl bg-bad-soft px-4 py-2.5 text-sm font-medium text-bad">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
      {error}
    </p>
  );
}

/** Réseaux OAuth : d'abord les clés de l'application développeur, puis l'autorisation chez le réseau. */
function OAuthDialog({ provider, configured, onClose }: { provider: ProviderMeta; configured: boolean; onClose: () => void }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [ready, setReady] = useState(configured);
  const [clientId, setClientId] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const oauth = provider.oauth!;
  const callback = `${origin}/api/oauth/${provider.id}/callback`;
  const needsHttps = oauth.https && origin.startsWith("http://");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const result = await saveProviderApp(provider.id, clientId, secret);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setReady(true);
    startTransition(() => router.refresh());
  }

  return (
    <Modal onClose={onClose} label={`Connecter ${provider.name}`} className="sm:max-w-[480px]">
      <div className="flex flex-col gap-4 overflow-y-auto p-6">
        <DialogHeader provider={provider} onClose={onClose} />

        {ready ? (
          <>
            <p className="flex items-center gap-2 rounded-2xl bg-ok-soft px-4 py-3 text-sm font-medium text-ok">
              <Check className="size-4 shrink-0" />
              Clés de l'application enregistrées.
            </p>
            <p className="text-[13px] leading-relaxed text-sub">
              Tu vas être redirigé vers {provider.name} pour autoriser Castix à publier sur ton compte.
            </p>
            {needsHttps && (
              <ErrorLine error={`${provider.name} refuse les adresses en http : ouvre Castix en https (APP_URL) pour ce réseau.`} />
            )}
            <div className="flex items-center justify-between gap-3 pt-1">
              <Button variant="ghost" size="sm" onClick={() => setReady(false)}>
                <KeyRound className="size-3.5" />
                Changer les clés
              </Button>
              <a
                href={`/api/oauth/${provider.id}/start`}
                className="inline-flex h-10 items-center rounded-full bg-accent px-4 text-sm font-medium text-white transition hover:brightness-110"
              >
                Continuer avec {provider.name}
              </a>
            </div>
          </>
        ) : (
          <form onSubmit={save} className="flex flex-col gap-4">
            <p className="text-[13px] leading-relaxed text-sub">
              Réglage à faire une seule fois pour tout l'espace. Ensuite, toi et ton équipe connecterez vos comptes{" "}
              {provider.name} d'un simple clic, sans jamais revoir cet écran.
            </p>
            <Help provider={provider} />

            <div className="flex flex-col gap-1.5 text-sm font-medium">
              Adresse de retour à déclarer
              <div className="flex h-11 items-center gap-2 rounded-full border border-dashed border-line bg-bg pl-4 pr-1.5">
                <code className="min-w-0 flex-1 truncate font-mono text-xs font-normal text-sub">{callback}</code>
                <Button
                  variant="soft"
                  size="sm"
                  onClick={() => {
                    void navigator.clipboard.writeText(callback).catch(() => null);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  {copied ? "Copié" : "Copier"}
                </Button>
              </div>
            </div>

            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {oauth.idLabel}
              <input
                autoFocus
                required
                autoComplete="off"
                spellCheck={false}
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className={INPUT}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {oauth.secretLabel}
              <input
                required
                type="password"
                autoComplete="off"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                className={INPUT}
              />
            </label>

            <ErrorLine error={error} />

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="flex items-center gap-1.5 text-xs text-faint">
                <Lock className="size-3.5" />
                Chiffré et stocké sur ta machine
              </span>
              <Button type="submit" variant="primary" disabled={busy}>
                {busy && <LoaderCircle className="size-4 animate-spin" />}
                Enregistrer
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}

function ConnectDialog({ provider, onClose }: { provider: ProviderMeta; onClose: () => void }) {
  const { report } = useApp();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const result = await connectChannel(provider.id, values);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    report(result);
    startTransition(() => router.refresh());
    onClose();
  }

  return (
    <Modal onClose={onClose} label={`Connecter ${provider.name}`} className="sm:max-w-[460px]">
      <form onSubmit={submit} className="flex flex-col gap-4 overflow-y-auto p-6">
        <DialogHeader provider={provider} onClose={onClose} />
        <Help provider={provider} />

        {provider.fields.map((f, i) => (
          <label key={f.key} className="flex flex-col gap-1.5 text-sm font-medium">
            {f.label}
            <input
              autoFocus={i === 0}
              required
              type={f.secret ? "password" : "text"}
              autoComplete="off"
              spellCheck={false}
              placeholder={f.placeholder}
              value={values[f.key] ?? ""}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              className={INPUT}
            />
          </label>
        ))}

        <ErrorLine error={error} />

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="flex items-center gap-1.5 text-xs text-faint">
            <Lock className="size-3.5" />
            Chiffré et stocké sur ta machine
          </span>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Connecter
          </Button>
        </div>
      </form>
    </Modal>
  );
}
