"use client";

import { Check, TriangleAlert } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { Result } from "@/lib/actions";
import type { ChannelDTO, CustomerDTO, MediaDTO, PostDTO, PostSettings, SetDTO, SignatureDTO, TagDTO, UserDTO } from "@/lib/types";
import { Composer } from "./composer";
import { cn } from "./ui";

export type ComposerInit = {
  post?: PostDTO;
  date?: Date;
  /** Contenu de départ pour un nouveau post (duplication). */
  seed?: { content: string; media: MediaDTO[]; settings?: PostSettings; channelIds: string[] };
};

type Toast = { id: number; text: string; warn: boolean };

type App = {
  me: UserDTO;
  channels: ChannelDTO[];
  signatures: SignatureDTO[];
  sets: SetDTO[];
  tags: TagDTO[];
  customers: CustomerDTO[];
  openComposer: (init?: ComposerInit) => void;
  toast: (text: string, warn?: boolean) => void;
  /** Affiche le résultat d'une action serveur ; renvoie true si elle a réussi. */
  report: (result: Result) => boolean;
};

const Ctx = createContext<App | null>(null);

export function useApp() {
  const app = useContext(Ctx);
  if (!app) throw new Error("useApp hors de AppProvider");
  return app;
}

export function AppProvider({
  me,
  channels,
  signatures,
  sets,
  tags,
  customers,
  children,
}: {
  me: UserDTO;
  channels: ChannelDTO[];
  signatures: SignatureDTO[];
  sets: SetDTO[];
  tags: TagDTO[];
  customers: CustomerDTO[];
  children: React.ReactNode;
}) {
  const [composer, setComposer] = useState<{ key: number; init: ComposerInit } | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  const toast = useCallback((text: string, warn = false) => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-2), { id, text, warn }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), warn ? 9000 : 4000);
  }, []);

  const report = useCallback(
    (result: Result) => {
      if (!result.ok) toast(result.error, true);
      else if (result.notice) toast(result.notice, result.warn);
      return result.ok;
    },
    [toast],
  );

  const openComposer = useCallback((init: ComposerInit = {}) => setComposer({ key: ++seq.current, init }), []);

  const app = useMemo(
    () => ({ me, channels, signatures, sets, tags, customers, openComposer, toast, report }),
    [me, channels, signatures, sets, tags, customers, openComposer, toast, report],
  );

  return (
    <Ctx.Provider value={app}>
      {children}
      {composer && <Composer key={composer.key} init={composer.init} onClose={() => setComposer(null)} />}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "animate-pop pointer-events-auto flex max-w-xl items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium shadow-card",
              t.warn ? "bg-bad text-white" : "bg-fg text-bg",
            )}
          >
            {t.warn ? <TriangleAlert className="mt-0.5 size-4 shrink-0" /> : <Check className="mt-0.5 size-4 shrink-0" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
