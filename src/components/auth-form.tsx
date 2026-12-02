"use client";

import { ArrowLeft, ArrowRight, Eye, EyeOff, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { login, register } from "@/lib/auth-actions";
import { LogoLoader, LogoMark, ProviderLogo, cn } from "./ui";

const NETWORKS = ["youtube", "tiktok", "instagram", "x", "linkedin", "facebook", "bluesky", "mastodon", "discord", "telegram"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

/** Décor : de grandes orbites qui tournent lentement derrière le formulaire, reprise du logo. */
function Orbits() {
  const rings = [
    { r: 210, speed: "26s", dot: 5 },
    { r: 340, speed: "44s", dot: 4 },
    { r: 480, speed: "70s", dot: 6 },
    { r: 630, speed: "96s", dot: 4 },
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="glow-pulse absolute left-1/2 top-1/2 size-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--accent) 22%, transparent), transparent 65%)" }}
      />
      <svg viewBox="-700 -700 1400 1400" className="absolute left-1/2 top-1/2 size-[1400px] -translate-x-1/2 -translate-y-1/2">
        {rings.map((ring, i) => (
          <g key={ring.r}>
            <circle r={ring.r} fill="none" stroke="var(--faint)" strokeWidth="1" opacity={0.5 - i * 0.08} />
            <g className="orbit-slow" style={{ "--orbit-speed": ring.speed, animationDirection: i % 2 ? "reverse" : "normal" } as React.CSSProperties}>
              <circle cx={ring.r} cy="0" r={ring.dot} fill="var(--accent)" opacity={0.95 - i * 0.15} />
              <circle cx={-ring.r * 0.6} cy={ring.r * 0.8} r={ring.dot * 0.6} fill="var(--faint)" />
            </g>
          </g>
        ))}
      </svg>
      {/* Fondu vers les bords pour que le décor ne gêne pas la lecture */}
      <div className="absolute inset-0" style={{ background: "radial-gradient(circle at center, transparent 42%, var(--bg) 92%)" }} />
    </div>
  );
}

const INPUT =
  "h-[52px] w-full rounded-2xl border border-line bg-bg/70 px-4 text-[15px] outline-none transition placeholder:text-faint focus:border-accent focus:bg-bg focus:ring-4 focus:ring-accent/15 focus-visible:outline-none";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-[13px] font-medium text-sub">{label}</span>
      {children}
    </label>
  );
}

const STRENGTH = [
  { label: "Trop court", color: "var(--bad)" },
  { label: "Faible", color: "var(--bad)" },
  { label: "Correct", color: "var(--warn)" },
  { label: "Bon", color: "var(--ok)" },
  { label: "Solide", color: "var(--ok)" },
];

function strength(password: string) {
  if (password.length < 8) return 0;
  let score = 1;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password) && /[^\p{L}\d]/u.test(password)) score++;
  return score;
}

/**
 * Connexion et inscription en deux étapes : d'abord l'adresse e-mail (ou Google),
 * puis le mot de passe, avec le nom en plus à l'inscription.
 */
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
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const signup = mode === "register";
  const level = strength(password);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (step === 1) {
      if (!EMAIL.test(email.trim())) return setError("Cette adresse e-mail n'a pas l'air valide.");
      return setStep(2);
    }
    setBusy(true);
    // Le logo animé tourne d'abord 1,2 s, puis on envoie la demande : dès que la session est ouverte,
    // Next recharge la page et redirige aussitôt, donc attendre après coup ne laisserait rien voir.
    await new Promise((r) => setTimeout(r, 1200));
    const result = signup ? await register({ name, email, password, invite }) : await login({ email, password });
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }
    // L'écran de chargement reste affiché jusqu'à l'arrivée dans l'app.
    router.replace("/calendar");
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4 py-10">
      <Orbits />

      {/* Chargement : le logo prend tout l'écran */}
      {busy && (
        <div className="animate-fade fixed inset-0 z-50 grid place-items-center bg-bg/85 backdrop-blur-md">
          <LogoLoader size={96} label={signup ? "Création de ton espace…" : "Connexion…"} />
        </div>
      )}

      <main className="rise-in relative flex w-full max-w-[420px] flex-col items-center gap-8">
        <div className="flex flex-col items-center gap-5 text-center">
          <span className="grid size-16 place-items-center rounded-[22px] border border-line bg-surface shadow-card">
            <LogoMark size={38} />
          </span>
          <div>
            <h1 className="text-[34px] font-semibold leading-[1.1] tracking-[-0.03em]">
              {signup ? (firstRun ? "Crée ton espace" : "Rejoins l'équipe") : "Content de te revoir"}
            </h1>
            <p className="mx-auto max-w-[330px] pt-2.5 text-[15px] leading-relaxed text-sub">
              {signup
                ? firstRun
                  ? "Un seul calendrier pour tous tes réseaux."
                  : "Tu as été invité sur castix."
                : "Retrouve ton calendrier et tes publications."}
            </p>
          </div>
        </div>

        <div className="w-full rounded-[32px] border border-line bg-surface/85 p-7 shadow-card backdrop-blur-xl sm:p-8">
          {/* Progression */}
          <div className="flex items-center gap-3 pb-6">
            <span className="text-xs font-medium text-sub">Étape {step} sur 2</span>
            <span className="flex flex-1 gap-1.5">
              <span className="h-1 flex-1 rounded-full bg-accent" />
              <span className={cn("h-1 flex-1 rounded-full transition-colors duration-300", step === 2 ? "bg-accent" : "bg-line")} />
            </span>
          </div>

          <form onSubmit={submit} noValidate={step === 1} className="flex flex-col gap-4">
            {step === 1 ? (
              <div key="step-1" className="rise-in flex flex-col gap-4">
                <a
                  href={`/api/auth/google/start${invite ? `?invite=${encodeURIComponent(invite)}` : ""}`}
                  className="flex h-[52px] items-center justify-center gap-3 rounded-2xl border border-[#dadce0] bg-white text-[15px] font-medium text-[#1f1f1f] transition hover:bg-[#f1f3f4] active:scale-[0.99]"
                >
                  <GoogleMark />
                  Continuer avec Google
                </a>

                <div className="flex items-center gap-4 py-1 text-xs font-medium text-faint">
                  <span className="h-px flex-1 bg-line" />
                  ou
                  <span className="h-px flex-1 bg-line" />
                </div>

                <Field label="Adresse e-mail">
                  <input
                    autoFocus
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="toi@exemple.com"
                    className={INPUT}
                  />
                </Field>
              </div>
            ) : (
              <div key="step-2" className="rise-in flex flex-col gap-4">
                {/* Rappel de l'adresse, avec retour à l'étape 1 */}
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setError(null);
                  }}
                  className="group flex h-11 items-center gap-2.5 self-start rounded-full bg-muted pl-2 pr-4 text-sm transition hover:bg-line"
                >
                  <span className="grid size-7 place-items-center rounded-full bg-surface text-sub transition group-hover:text-fg">
                    <ArrowLeft className="size-4" />
                  </span>
                  <span className="max-w-[260px] truncate font-medium">{email.trim()}</span>
                </button>

                {signup && (
                  <Field label="Nom">
                    <input
                      autoFocus
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      placeholder="Prénom et nom"
                      className={INPUT}
                    />
                  </Field>
                )}

                <Field label="Mot de passe">
                  <span className="relative">
                    <input
                      autoFocus={!signup}
                      required
                      type={show ? "text" : "password"}
                      minLength={signup ? 8 : undefined}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={signup ? "new-password" : "current-password"}
                      placeholder={signup ? "8 caractères minimum" : "Mot de passe"}
                      className={cn(INPUT, "pr-12")}
                    />
                    <button
                      type="button"
                      onClick={() => setShow((s) => !s)}
                      aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                      className="absolute right-2.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-faint transition hover:bg-muted hover:text-fg"
                    >
                      {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                    </button>
                  </span>
                  {signup && password && (
                    <span className="flex items-center gap-3">
                      <span className="flex flex-1 gap-1">
                        {[1, 2, 3, 4].map((i) => (
                          <span
                            key={i}
                            className="h-1 flex-1 rounded-full transition-colors"
                            style={{ background: i <= level ? STRENGTH[level].color : "var(--line)" }}
                          />
                        ))}
                      </span>
                      <span className="w-20 text-right text-xs text-sub">{STRENGTH[level].label}</span>
                    </span>
                  )}
                </Field>
              </div>
            )}

            {error && (
              <p role="alert" className="flex items-start gap-2.5 rounded-2xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="group mt-1 flex h-[52px] items-center justify-center gap-2 rounded-2xl bg-accent text-[15px] font-semibold text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
            >
              {step === 1 ? "Continuer" : signup ? "Créer mon compte" : "Se connecter"}
              <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" />
            </button>
          </form>
        </div>

        {!firstRun && (
          <p className="text-center text-sm text-sub">
            {signup ? (
              <>
                Déjà un compte ?{" "}
                <Link href="/login" className="font-medium text-fg underline-offset-4 hover:underline">
                  Se connecter
                </Link>
              </>
            ) : (
              "Pas encore de compte ? Demande un lien d'invitation à un administrateur."
            )}
          </p>
        )}

        <div className="flex flex-col items-center gap-3 pt-2">
          <p className="text-xs font-medium text-faint">Publie sur</p>
          <div className="flex flex-wrap justify-center gap-4 text-faint">
            {NETWORKS.map((n) => (
              <ProviderLogo key={n} provider={n} size={18} />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
