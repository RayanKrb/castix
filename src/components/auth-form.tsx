"use client";

import { CalendarClock, LoaderCircle, Repeat, TriangleAlert, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { login, register } from "@/lib/auth-actions";
import { Button, Logo, ProviderDot } from "./ui";

const FIELD =
  "h-12 rounded-2xl border border-line bg-surface px-4 text-[15px] font-normal outline-none transition placeholder:text-faint focus:border-accent focus:ring-4 focus:ring-accent/15";

const NETWORKS = ["youtube", "tiktok", "instagram", "x", "linkedin", "facebook", "bluesky", "mastodon", "discord", "telegram"];

const POINTS = [
  { icon: CalendarClock, title: "Un seul calendrier", text: "Tous tes réseaux, jour par jour, au même endroit." },
  { icon: Repeat, title: "Programme et oublie", text: "Posts récurrents, fils, reprise des échecs." },
  { icon: Users, title: "À plusieurs", text: "Rôles, invitations et validation par lien." },
];

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** Volet de marque : ce que fait Castix, avec un aperçu stylisé de l'interface. */
function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-40 -top-40 size-[560px] rounded-full opacity-60 blur-3xl"
        style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--accent) 34%, transparent), transparent 70%)" }}
      />
      <Logo className="relative" />

      <div className="relative flex flex-col gap-10">
        <div className="flex flex-col gap-4">
          <h2 className="max-w-md text-[44px] font-semibold leading-[1.05] tracking-[-0.03em]">
            Écris une fois.
            <br />
            <span className="text-accent">Diffuse partout.</span>
          </h2>
          <p className="max-w-sm text-[15px] leading-relaxed text-sub">
            Programme tes publications sur tous tes réseaux depuis un seul calendrier, seul ou en équipe.
          </p>
        </div>

        {/* Aperçu : un post programmé et les jours de la semaine */}
        <div aria-hidden className="flex max-w-md flex-col gap-3">
          <div className="flex gap-2">
            {["L", "M", "M", "J", "V"].map((d, i) => (
              <div key={i} className="flex h-24 flex-1 flex-col gap-1.5 rounded-2xl border border-line bg-bg p-2">
                <span className={i === 2 ? "grid size-6 place-items-center rounded-full bg-accent text-[11px] font-semibold text-white" : "grid size-6 place-items-center text-[11px] font-medium text-sub"}>
                  {d}
                </span>
                {(i === 0 || i === 2 || i === 3) && <span className="h-2 rounded-full bg-accent/60" style={{ width: `${70 - i * 8}%` }} />}
                {(i === 2 || i === 4) && <span className="h-2 w-2/3 rounded-full bg-line" />}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-bg p-3.5 shadow-card">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent font-semibold text-white">C</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Nouveau post programmé</p>
              <p className="text-xs text-sub">Mercredi · 18:30 · 4 réseaux</p>
            </div>
            <span className="flex -space-x-1.5">
              {NETWORKS.slice(0, 4).map((n) => (
                <span key={n} className="rounded-full ring-2 ring-bg">
                  <ProviderDot provider={n} size={24} />
                </span>
              ))}
            </span>
          </div>
        </div>

        <ul className="flex max-w-md flex-col gap-4">
          {POINTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <Icon className="size-[18px]" />
              </span>
              <div className="leading-snug">
                <p className="text-sm font-medium">{title}</p>
                <p className="text-[13px] text-sub">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative flex flex-col gap-3">
        <p className="text-xs font-medium text-faint">Publie sur</p>
        <div className="flex flex-wrap gap-2">
          {NETWORKS.map((n) => (
            <ProviderDot key={n} provider={n} size={30} />
          ))}
        </div>
      </div>
    </aside>
  );
}

export function AuthForm({
  mode,
  invite,
  firstRun,
  initialError,
}: {
  mode: "login" | "register";
  invite?: string;
  firstRun?: boolean;
  initialError?: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const signup = mode === "register";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    // En cas de succès l'action redirige : on ne revient ici que sur une erreur.
    const result = signup ? await register({ name, email, password, invite }) : await login({ email, password });
    setBusy(false);
    if (result && !result.ok) setError(result.error);
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <BrandPanel />

      <main className="flex flex-col px-6 py-8 sm:px-10">
        <Logo className="lg:hidden" />

        <div className="m-auto flex w-full max-w-[400px] flex-col gap-7 py-10">
          <div>
            <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.02em]">
              {signup ? (firstRun ? "Crée ton espace" : "Rejoins l'équipe") : "Content de te revoir"}
            </h1>
            <p className="pt-2 text-[15px] text-sub">
              {signup
                ? firstRun
                  ? "Ce premier compte sera le propriétaire de l'espace."
                  : "Tu as été invité : crée ton compte pour y accéder."
                : "Connecte-toi pour retrouver ton calendrier."}
            </p>
          </div>

          <a
            href={`/api/auth/google/start${invite ? `?invite=${encodeURIComponent(invite)}` : ""}`}
            className="flex h-12 items-center justify-center gap-3 rounded-2xl border border-[#dadce0] bg-white text-[15px] font-medium text-[#1f1f1f] transition hover:bg-[#f7f8f8]"
          >
            <GoogleMark />
            Continuer avec Google
          </a>

          <div className="flex items-center gap-4 text-xs font-medium text-faint">
            <span className="h-px flex-1 bg-line" />
            ou avec ton e-mail
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4">
            {signup && (
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Nom
                <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Ton nom" className={FIELD} />
              </label>
            )}
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Adresse e-mail
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="toi@exemple.com"
                className={FIELD}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Mot de passe
              <input
                required
                type="password"
                minLength={signup ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={signup ? "new-password" : "current-password"}
                placeholder={signup ? "8 caractères minimum" : "Ton mot de passe"}
                className={FIELD}
              />
            </label>

            {error && (
              <p role="alert" className="flex items-start gap-2.5 rounded-2xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            )}

            <Button type="submit" variant="primary" disabled={busy} className="mt-1 h-12 rounded-2xl text-[15px]">
              {busy && <LoaderCircle className="size-4 animate-spin" />}
              {signup ? "Créer mon compte" : "Se connecter"}
            </Button>
          </form>

          {!firstRun && (
            <p className="text-center text-sm text-sub">
              {signup ? (
                <>
                  Déjà un compte ?{" "}
                  <Link href="/login" className="font-medium text-fg hover:underline">
                    Se connecter
                  </Link>
                </>
              ) : (
                "Pas encore de compte ? Demande un lien d'invitation à un administrateur."
              )}
            </p>
          )}
        </div>

        <p className="text-center text-xs text-faint">Tes identifiants de réseaux sont chiffrés et ne quittent pas ton serveur.</p>
      </main>
    </div>
  );
}
