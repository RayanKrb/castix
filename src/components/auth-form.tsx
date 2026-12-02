"use client";

import { LoaderCircle, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { login, register } from "@/lib/auth-actions";
import { Button, Logo } from "./ui";

const FIELD =
  "h-12 rounded-full border border-line bg-bg px-5 text-[15px] font-normal outline-none transition placeholder:text-faint focus:border-faint";

export function AuthForm({ mode, invite, firstRun }: { mode: "login" | "register"; invite?: string; firstRun?: boolean }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="flex w-full max-w-[400px] flex-col gap-7">
        <Logo className="self-center" />

        <form onSubmit={submit} className="flex flex-col gap-4 rounded-[28px] border border-line bg-surface p-7 shadow-card">
          <div className="pb-1">
            <h1 className="text-2xl font-semibold tracking-tight">
              {signup ? (firstRun ? "Crée ton espace" : "Rejoins l'équipe") : "Content de te revoir"}
            </h1>
            <p className="pt-1 text-sm text-sub">
              {signup
                ? firstRun
                  ? "Ce premier compte sera le propriétaire de Castix."
                  : "Tu as été invité : crée ton compte pour accéder à l'espace."
                : "Connecte-toi pour programmer tes publications."}
            </p>
          </div>

          {signup && (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Nom
              <input required autoFocus value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={FIELD} />
            </label>
          )}
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Adresse e-mail
            <input
              required
              autoFocus={!signup}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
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
              className={FIELD}
            />
            {signup && <span className="text-xs font-normal text-sub">8 caractères minimum.</span>}
          </label>

          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-2xl bg-bad-soft px-4 py-2.5 text-sm font-medium text-bad">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" disabled={busy} className="mt-1 h-12 text-[15px]">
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
    </main>
  );
}
