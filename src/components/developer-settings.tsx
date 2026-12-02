"use client";

import { Check, Copy, KeyRound, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { addWebhook, deleteWebhook, generateApiKey } from "@/lib/actions";
import type { WebhookDTO } from "@/lib/types";
import { useApp } from "./app-context";
import { Button } from "./ui";

/** Réglages pour brancher Castix à d'autres outils : clé d'API et webhooks. */
export function DeveloperSettings({ hasApiKey, webhooks }: { hasApiKey: boolean; webhooks: WebhookDTO[] }) {
  const { report, toast } = useApp();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [key, setKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  async function generate() {
    setBusy("key");
    const result = await generateApiKey();
    setBusy(null);
    if (!result.ok) return toast(result.error, true);
    setKey(result.value ?? null);
    startTransition(() => router.refresh());
  }

  async function run(name: string, action: () => ReturnType<typeof deleteWebhook>, after?: () => void) {
    setBusy(name);
    const ok = report(await action());
    setBusy(null);
    if (ok) {
      after?.();
      startTransition(() => router.refresh());
    }
  }

  return (
    <>
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">API publique</h2>
          <p className="text-sm text-sub">
            Pour créer des posts depuis un autre outil (n8n, Make, un script). La clé se passe dans l'en-tête{" "}
            <code className="font-mono text-[13px]">Authorization</code>.
          </p>
        </div>

        {key ? (
          <div className="flex flex-col gap-2 rounded-3xl border border-accent bg-accent-soft p-4">
            <p className="text-sm font-medium">Ta clé d'API. Copie-la maintenant : elle ne sera plus affichée.</p>
            <div className="flex h-11 items-center gap-2 rounded-full bg-surface pl-4 pr-1.5">
              <code className="min-w-0 flex-1 truncate font-mono text-xs">{key}</code>
              <Button
                variant="soft"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(key).catch(() => null);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copied ? "Copié" : "Copier"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-surface p-4">
            <p className="text-sm text-sub">
              {hasApiKey ? "Une clé est active. En générer une nouvelle désactive l'ancienne." : "Aucune clé pour l'instant."}
            </p>
            <Button variant={hasApiKey ? "soft" : "primary"} disabled={busy !== null} onClick={generate}>
              {busy === "key" ? <LoaderCircle className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
              {hasApiKey ? "Régénérer la clé" : "Générer une clé"}
            </Button>
          </div>
        )}

        <div className="overflow-x-auto rounded-3xl border border-line bg-surface p-4 font-mono text-xs leading-relaxed text-sub">
          <p>GET&nbsp;&nbsp;&nbsp;&nbsp;{origin}/api/public/v1/integrations</p>
          <p>GET&nbsp;&nbsp;&nbsp;&nbsp;{origin}/api/public/v1/posts?from=…&amp;to=…</p>
          <p>POST&nbsp;&nbsp;&nbsp;{origin}/api/public/v1/posts</p>
          <p>POST&nbsp;&nbsp;&nbsp;{origin}/api/public/v1/upload</p>
          <p>DELETE&nbsp;{origin}/api/public/v1/posts/:id</p>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Webhooks</h2>
          <p className="text-sm text-sub">
            Castix appelle ces adresses à chaque publication, réussie ou non, avec le détail par canal.
          </p>
        </div>

        {webhooks.length > 0 && (
          <ul className="flex flex-col gap-2">
            {webhooks.map((w) => (
              <li key={w.id} className="flex items-center gap-3 rounded-3xl border border-line bg-surface py-2 pl-4 pr-2">
                <code className="min-w-0 flex-1 truncate font-mono text-xs">{w.url}</code>
                <Button
                  variant="danger"
                  size="icon"
                  className="size-8"
                  aria-label="Supprimer le webhook"
                  disabled={busy !== null}
                  onClick={() => run(`w-${w.id}`, () => deleteWebhook(w.id))}
                >
                  {busy === `w-${w.id}` ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run("hook", () => addWebhook(url), () => setUrl(""));
          }}
        >
          <input
            required
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://exemple.com/webhook"
            aria-label="Adresse du webhook"
            className="h-10 min-w-0 flex-1 rounded-full border border-line bg-bg px-4 text-sm outline-none transition placeholder:text-faint focus:border-faint"
          />
          <Button type="submit" variant="primary" disabled={busy !== null}>
            {busy === "hook" ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Ajouter
          </Button>
        </form>
      </section>
    </>
  );
}
