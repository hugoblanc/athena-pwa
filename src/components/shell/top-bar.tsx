"use client";

import { Bookmark, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import Link from "next/link";
import { LocaleSwitcher } from "@/components/i18n/locale-switcher";
import { trackFeature } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import { useHydrated } from "@/lib/use-hydrated";
import { AccountButton } from "./account-nav";
import { Brand } from "./brand";

/** Bouton d'action rond de la top-bar (même gabarit pour toutes les actions). */
const actionClass =
  "grid size-9 shrink-0 place-items-center rounded-full text-text-dim transition-colors hover:bg-surface-2 hover:text-text [&_svg]:size-[19px]";

/**
 * Barre supérieure mobile (< lg) : marque + actions. Doit tenir dès 360 px :
 * actions compactes (36 px, sans cadre) et marque qui ne rétrécit pas.
 */
export function TopBar({ className }: { className?: string }) {
  const tc = useTranslations("common");
  const trl = useTranslations("readingList");
  return (
    <header
      className={cn(
        "sticky top-0 z-10 flex items-center justify-between bg-bg px-5 pt-[max(14px,env(safe-area-inset-top))] pb-3.5",
        className,
      )}
    >
      <Brand className="shrink-0" />
      <div className="flex min-w-0 items-center gap-1">
        <LocaleSwitcher label={tc("language")} compact />
        <Link
          href="/reading-list"
          aria-label={trl("title")}
          className={actionClass}
        >
          <Bookmark />
        </Link>
        <ThemeToggle />
        <AccountButton />
      </div>
    </header>
  );
}

/** Bascule clair/sombre. Exporté pour réutilisation (sidebar desktop, réglages). */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useHydrated();

  // Avant le montage client, on rend un placeholder stable (identique SSR/client)
  // pour éviter tout hydration mismatch lié au thème résolu.
  if (!mounted) {
    return (
      <button type="button" aria-label="Changer de thème" className={actionClass}>
        <Moon />
      </button>
    );
  }

  const isDark = resolvedTheme === "dark";
  return (
    <button
      type="button"
      aria-label={isDark ? "Passer en clair" : "Passer en sombre"}
      className={actionClass}
      onClick={() => {
        trackFeature("theme_toggle");
        setTheme(isDark ? "light" : "dark");
      }}
    >
      {isDark ? <Sun /> : <Moon />}
    </button>
  );
}
