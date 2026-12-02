"use client";

import { CalendarDays, ChartColumn, Images, LayoutList, LogOut, Palette, PenLine, Plus, Radio, Settings2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/lib/auth-actions";
import { ROLE_LABELS } from "@/lib/types";
import { useApp } from "./app-context";
import { Button, ChannelAvatar, Logo, cn } from "./ui";

const NAV = [
  { href: "/calendar", label: "Calendrier", icon: CalendarDays },
  { href: "/posts", label: "Publications", icon: LayoutList },
  { href: "/stats", label: "Statistiques", icon: ChartColumn },
  { href: "/media", label: "Médiathèque", icon: Images },
  { href: "/channels", label: "Canaux", icon: Radio },
  { href: "/settings", label: "Réglages", icon: Settings2 },
];

export function Sidebar() {
  const pathname = usePathname();
  const { channels, me, openComposer } = useApp();
  const canWrite = me.role !== "VIEWER";

  return (
    <>
      {/* Mobile */}
      <header className="sticky top-0 z-30 flex items-center gap-0.5 border-b border-line bg-surface/90 px-3 py-2 backdrop-blur md:hidden">
        <Logo className="mr-auto" />
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-label={label}
            className={cn(
              "grid size-9 place-items-center rounded-full transition",
              pathname.startsWith(href) ? "bg-muted text-fg" : "text-sub",
            )}
          >
            <Icon className="size-[18px]" />
          </Link>
        ))}
        {canWrite && (
          <Button variant="primary" size="icon" onClick={() => openComposer()} aria-label="Nouveau post">
            <Plus className="size-5" />
          </Button>
        )}
      </header>

      {/* Bureau */}
      <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-line bg-surface px-3 py-4 md:flex">
        <Link href="/calendar" className="px-2 pb-5">
          <Logo />
        </Link>

        {canWrite && (
          <Button variant="primary" className="mb-4 h-11 w-full justify-start px-4" onClick={() => openComposer()}>
            <PenLine className="size-[17px]" />
            Nouveau post
          </Button>
        )}

        <nav className="flex flex-col gap-0.5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-full px-3.5 text-sm font-medium transition",
                  active ? "bg-muted text-fg" : "text-sub hover:bg-muted/60 hover:text-fg",
                )}
              >
                <Icon className="size-[17px]" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-7 flex min-h-0 flex-1 flex-col">
          <p className="px-3.5 pb-2 text-xs font-medium text-faint">Canaux</p>
          <div className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
            {channels.map((c) => (
              <Link
                key={c.id}
                href="/channels"
                className={cn(
                  "flex items-center gap-2.5 rounded-full px-2.5 py-1.5 text-sm transition hover:bg-muted/60",
                  c.disabled && "opacity-50",
                )}
              >
                <ChannelAvatar channel={c} size={26} />
                <span className="truncate">{c.name}</span>
              </Link>
            ))}
            <Link
              href="/channels"
              className="flex items-center gap-2.5 rounded-full px-2.5 py-1.5 text-sm text-sub transition hover:bg-muted/60 hover:text-fg"
            >
              <span className="grid size-[26px] place-items-center rounded-full border border-dashed border-faint">
                <Plus className="size-3.5" />
              </span>
              Ajouter un canal
            </Link>
          </div>
        </div>

        {/* Compte */}
        <div className="flex items-center gap-2.5 border-t border-line pt-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold uppercase text-white">
            {me.name.slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium">{me.name}</p>
            <p className="truncate text-xs text-sub">{ROLE_LABELS[me.role]}</p>
          </div>
          <Link
            href="/settings#apparence"
            aria-label="Changer de thème"
            title="Thèmes"
            className="grid size-8 place-items-center rounded-full text-sub transition hover:bg-muted hover:text-fg"
          >
            <Palette className="size-4" />
          </Link>
          <form action={logout}>
            <Button type="submit" variant="ghost" size="icon" className="size-8" aria-label="Se déconnecter" title="Se déconnecter">
              <LogOut className="size-4" />
            </Button>
          </form>
        </div>
      </aside>
    </>
  );
}
