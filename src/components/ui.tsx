"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { providerMeta } from "@/lib/providers/meta";
import type { ChannelDTO, PostStatus } from "@/lib/types";

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

// ───────── Bouton ─────────

const VARIANTS = {
  primary: "bg-accent text-white hover:brightness-110 active:brightness-95",
  solid: "bg-fg text-bg hover:opacity-90",
  soft: "bg-muted text-fg hover:bg-line",
  ghost: "text-sub hover:bg-muted hover:text-fg",
  outline: "border border-line bg-surface text-fg hover:bg-muted",
  danger: "text-bad hover:bg-bad-soft",
};

export function Button({
  variant = "soft",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS; size?: "sm" | "md" | "icon" }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition disabled:pointer-events-none disabled:opacity-45",
        size === "sm" && "h-8 px-3 text-[13px]",
        size === "md" && "h-10 px-4 text-sm",
        size === "icon" && "size-9",
        VARIANTS[variant],
        className,
      )}
    />
  );
}

// ───────── Logo ─────────

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect width="32" height="32" rx="10" fill="var(--accent)" />
        <circle cx="11" cy="21" r="3" fill="#fff" />
        <path d="M11 13a8 8 0 0 1 8 8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M11 7a14 14 0 0 1 14 14" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".55" />
      </svg>
      <span className="text-[19px] font-semibold tracking-tight">castix</span>
    </span>
  );
}

// ───────── Avatar de canal ─────────

export function ProviderDot({ provider, size = 16 }: { provider: string; size?: number }) {
  const meta = providerMeta(provider);
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: meta.color, fontSize: size * (meta.glyph.length > 1 ? 0.42 : 0.58), lineHeight: 1 }}
      title={meta.name}
    >
      {meta.glyph}
    </span>
  );
}

export function ChannelAvatar({
  channel,
  size = 36,
  badge = true,
  className,
}: {
  channel: ChannelDTO;
  size?: number;
  badge?: boolean;
  className?: string;
}) {
  const meta = providerMeta(channel.provider);
  const [broken, setBroken] = useState(false);
  return (
    <span className={cn("relative inline-block shrink-0", className)} style={{ width: size, height: size }}>
      {channel.avatar && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={channel.avatar}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="size-full rounded-full bg-muted object-cover"
        />
      ) : (
        <span
          className="grid size-full place-items-center rounded-full font-semibold uppercase text-white"
          style={{ background: meta.color, fontSize: size * 0.4 }}
        >
          {channel.name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 1) || meta.glyph}
        </span>
      )}
      {badge && (
        <span className="absolute -bottom-0.5 -right-0.5 rounded-full ring-2 ring-surface">
          <ProviderDot provider={channel.provider} size={Math.max(12, Math.round(size * 0.42))} />
        </span>
      )}
    </span>
  );
}

// ───────── Vignette média (image ou vidéo) ─────────

export function MediaThumb({ media, className }: { media: { id: string; mime: string }; className?: string }) {
  const src = `/api/media/${media.id}`;
  if (media.mime.startsWith("video/")) {
    return <video src={`${src}#t=0.1`} muted playsInline preload="metadata" className={className} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" draggable={false} className={className} />;
}

// ───────── Statut ─────────

export const STATUS: Record<PostStatus, { label: string; text: string; bg: string; dot: string }> = {
  DRAFT: { label: "Brouillon", text: "text-sub", bg: "bg-muted", dot: "bg-faint" },
  SCHEDULED: { label: "Programmé", text: "text-info", bg: "bg-info-soft", dot: "bg-info" },
  PUBLISHING: { label: "En cours", text: "text-warn", bg: "bg-warn-soft", dot: "bg-warn" },
  PUBLISHED: { label: "Publié", text: "text-ok", bg: "bg-ok-soft", dot: "bg-ok" },
  PARTIAL: { label: "Partiel", text: "text-warn", bg: "bg-warn-soft", dot: "bg-warn" },
  FAILED: { label: "Échec", text: "text-bad", bg: "bg-bad-soft", dot: "bg-bad" },
};

export function StatusBadge({ status }: { status: PostStatus }) {
  const s = STATUS[status];
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium", s.bg, s.text)}>
      <span className={cn("size-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

// ───────── Modale ─────────

export function Modal({
  onClose,
  children,
  className,
  label,
}: {
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  label: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className="animate-fade fixed inset-0 z-50 grid place-items-end bg-black/45 backdrop-blur-[3px] sm:place-items-center sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cn(
          "animate-pop relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[28px] border border-line bg-surface shadow-card sm:rounded-[28px]",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon" onClick={onClick} aria-label="Fermer">
      <X className="size-[18px]" />
    </Button>
  );
}

// ───────── Dates (rendues côté client pour respecter le fuseau de l'utilisateur) ─────────

export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

const DATE_TIME = new Intl.DateTimeFormat("fr-FR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const TIME = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

export const fmtTime = (d: Date) => TIME.format(d);
export const fmtDateTime = (d: Date) => DATE_TIME.format(d);

export function LocalTime({ iso, mode = "datetime", className }: { iso: string; mode?: "datetime" | "time"; className?: string }) {
  const mounted = useMounted();
  const d = new Date(iso);
  return (
    <time dateTime={iso} className={className}>
      {mounted ? (mode === "time" ? fmtTime(d) : fmtDateTime(d)) : " "}
    </time>
  );
}
