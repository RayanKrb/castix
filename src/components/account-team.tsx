"use client";

import { Check, Copy, LoaderCircle, LogOut, Trash2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createInvite, deleteInvite, logout, removeUser, setUserRole, updateAccount } from "@/lib/auth-actions";
import { DEFAULT_THEME, THEMES, THEME_KEY } from "@/lib/themes";
import { type InviteDTO, ROLE_HELP, ROLE_LABELS, type Role, type UserDTO } from "@/lib/types";
import { useApp } from "./app-context";
import { Button, cn } from "./ui";

const INPUT =
  "h-10 rounded-full border border-line bg-bg px-4 text-sm font-normal outline-none transition placeholder:text-faint focus:border-faint";
const RANK: Record<Role, number> = { VIEWER: 0, MEMBER: 1, ADMIN: 2, OWNER: 3 };
const ROLES: Role[] = ["OWNER", "ADMIN", "MEMBER", "VIEWER"];

type Res = { ok: true; notice?: string; value?: string } | { ok: false; error: string };

/** Haut de la page Réglages : apparence, compte et équipe. */
export function AccountTeam({ users, invites }: { users: UserDTO[]; invites: InviteDTO[] }) {
  const { me, toast } = useApp();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const admin = RANK[me.role] >= RANK.ADMIN;

  // Apparence
  const [theme, setTheme] = useState(DEFAULT_THEME);
  useEffect(() => setTheme(document.documentElement.dataset.theme ?? DEFAULT_THEME), []);
  function applyTheme(id: string) {
    setTheme(id);
    document.documentElement.dataset.theme = id;
    try {
      localStorage.setItem(THEME_KEY, id);
    } catch {}
  }

  // Compte
  const [name, setName] = useState(me.name);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  // Équipe
  const [inviteRole, setInviteRole] = useState<Role>("MEMBER");
  const [copied, setCopied] = useState<string | null>(null);

  async function run(key: string, action: () => Promise<Res>, after?: (r: Res & { ok: true }) => void) {
    setBusy(key);
    const result = await action();
    setBusy(null);
    if (!result.ok) return toast(result.error, true);
    if (result.notice) toast(result.notice);
    after?.(result);
    startTransition(() => router.refresh());
  }

  function copyInvite(token: string) {
    void navigator.clipboard.writeText(`${window.location.origin}/register?invite=${token}`).catch(() => null);
    setCopied(token);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <>
      {/* Apparence */}
      <section id="apparence" className="flex scroll-mt-8 flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Apparence</h2>
          <p className="text-sm text-sub">Le thème est enregistré sur cet appareil.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {THEMES.map((t) => {
            const on = theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => applyTheme(t.id)}
                className={cn(
                  "flex flex-col gap-2 rounded-3xl border-2 p-2 text-left transition",
                  on ? "border-accent" : "border-line hover:border-faint",
                )}
              >
                <span className="flex h-16 flex-col justify-between rounded-2xl p-2.5" style={{ background: t.bg }}>
                  <span className="h-2 w-10 rounded-full" style={{ background: t.fg, opacity: 0.85 }} />
                  <span className="flex items-end justify-between">
                    <span className="h-5 w-12 rounded-lg" style={{ background: t.surface }} />
                    <span className="size-5 rounded-full" style={{ background: t.accent }} />
                  </span>
                </span>
                <span className="flex items-center justify-between px-1 text-sm font-medium">
                  {t.name}
                  {on && <Check className="size-4 text-accent" />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compte */}
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Mon compte</h2>
          <p className="text-sm text-sub">
            {me.email} · {ROLE_LABELS[me.role]}
          </p>
        </div>
        <form
          className="grid gap-3 rounded-3xl border border-line bg-surface p-4 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run("account", () => updateAccount({ name, currentPassword: current, newPassword: next }), () => {
              setCurrent("");
              setNext("");
            });
          }}
        >
          <label className="flex flex-col gap-1.5 text-xs font-medium text-sub">
            Nom
            <input required value={name} onChange={(e) => setName(e.target.value)} className={cn(INPUT, "text-fg")} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-sub">
            Mot de passe actuel
            <input
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
              className={cn(INPUT, "text-fg")}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-sub">
            Nouveau mot de passe
            <input
              type="password"
              value={next}
              minLength={8}
              onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password"
              placeholder="Laisser vide pour le garder"
              className={cn(INPUT, "text-fg")}
            />
          </label>
          <div className="flex items-center justify-between gap-2 sm:col-span-3">
            <Button variant="ghost" onClick={() => void logout()}>
              <LogOut className="size-4" />
              Se déconnecter
            </Button>
            <Button type="submit" variant="primary" disabled={busy !== null}>
              {busy === "account" && <LoaderCircle className="size-4 animate-spin" />}
              Enregistrer
            </Button>
          </div>
        </form>
      </section>

      {/* Équipe */}
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Équipe</h2>
          <p className="text-sm text-sub">Qui a accès à cet espace, et avec quels droits.</p>
        </div>

        <ul className="flex flex-col gap-2">
          {users.map((u) => {
            const editable = admin && u.id !== me.id && RANK[u.role] <= RANK[me.role];
            return (
              <li key={u.id} className="flex flex-wrap items-center gap-3 rounded-3xl border border-line bg-surface p-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold uppercase">
                  {u.name.slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate font-semibold">
                    {u.name}
                    {u.id === me.id && <span className="pl-2 text-xs font-normal text-sub">toi</span>}
                  </p>
                  <p className="truncate text-[13px] text-sub">{u.email}</p>
                </div>
                {editable ? (
                  <>
                    <select
                      value={u.role}
                      disabled={busy !== null}
                      aria-label={`Rôle de ${u.name}`}
                      onChange={(e) => void run(`role-${u.id}`, () => setUserRole(u.id, e.target.value as Role))}
                      className="h-9 rounded-full border border-line bg-bg px-3 text-sm outline-none"
                    >
                      {ROLES.filter((r) => RANK[r] <= RANK[me.role]).map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant="danger"
                      size="icon"
                      className="size-8"
                      aria-label={`Retirer ${u.name}`}
                      disabled={busy !== null}
                      onClick={() => void run(`rm-${u.id}`, () => removeUser(u.id))}
                    >
                      {busy === `rm-${u.id}` ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                    </Button>
                  </>
                ) : (
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-sub">{ROLE_LABELS[u.role]}</span>
                )}
              </li>
            );
          })}
        </ul>

        {admin && (
          <div className="flex flex-col gap-3 rounded-3xl border border-dashed border-line p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto text-sm font-medium">Inviter quelqu'un</span>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as Role)}
                aria-label="Rôle de l'invité"
                className="h-10 rounded-full border border-line bg-bg px-3.5 text-sm outline-none"
              >
                {ROLES.filter((r) => RANK[r] <= RANK[me.role]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
              <Button
                variant="primary"
                disabled={busy !== null}
                onClick={() => void run("invite", () => createInvite(inviteRole), (r) => r.value && copyInvite(r.value))}
              >
                {busy === "invite" ? <LoaderCircle className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
                Créer un lien
              </Button>
            </div>
            <p className="text-[13px] text-sub">{ROLE_HELP[inviteRole]}</p>

            {invites.map((i) => (
              <div key={i.id} className="flex h-11 items-center gap-2 rounded-full bg-muted/60 pl-4 pr-1.5">
                <span className="shrink-0 text-xs font-medium text-sub">{ROLE_LABELS[i.role]}</span>
                <code className="min-w-0 flex-1 truncate font-mono text-xs">…/register?invite={i.token}</code>
                <Button variant="soft" size="sm" onClick={() => copyInvite(i.token)}>
                  {copied === i.token ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  {copied === i.token ? "Copié" : "Copier"}
                </Button>
                <Button
                  variant="danger"
                  size="icon"
                  className="size-8"
                  aria-label="Annuler l'invitation"
                  disabled={busy !== null}
                  onClick={() => void run(`inv-${i.id}`, () => deleteInvite(i.id))}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
            {invites.length > 0 && <p className="text-xs text-faint">Chaque lien sert une fois et expire au bout de 7 jours.</p>}
          </div>
        )}
      </section>
    </>
  );
}
