"use client";

import "./globals.css";
import { AlertTriangle } from "lucide-react";
import posthog from "posthog-js";
import { useEffect, useSyncExternalStore } from "react";
import { dirFor, isLocale, LOCALE_COOKIE, type Locale } from "@/i18n/config";
import en from "../../messages/en.json";
import fa from "../../messages/fa.json";
import fr from "../../messages/fr.json";

const COPY: Record<Locale, typeof fr.errors> = {
  fr: fr.errors,
  en: en.errors,
  fa: fa.errors,
};

/** Locale lue dans le cookie (le provider next-intl du layout n'existe plus ici). */
function cookieLocale(): Locale {
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`),
  );
  const value = match?.[1];
  return isLocale(value) ? value : "fr";
}

const noopSubscribe = () => () => {};

/**
 * Dernier filet : erreur dans le layout racine lui-même. Remplace tout le
 * layout (donc pas de shell, pas de thème, pas de next-intl) : page autonome
 * et sobre, en thème sombre par défaut, traduite via le cookie de langue.
 */
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  // Cookie lu côté client ; FR au rendu serveur et à l'hydratation (pas de
  // décalage), puis bascule sur la langue du cookie.
  const locale = useSyncExternalStore(
    noopSubscribe,
    cookieLocale,
    () => "fr" as const,
  );
  const t = COPY[locale];

  useEffect(() => {
    if (posthog.__loaded)
      posthog.captureException(error, { boundary: "global" });
  }, [error]);

  return (
    <html lang={locale} dir={dirFor(locale)} data-theme="dark">
      <body className="bg-bg text-text antialiased">
        <title>{t.errorTitle}</title>
        <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
          <div className="grid size-14 place-items-center rounded-full bg-surface-2 text-text-faint">
            <AlertTriangle className="size-7" />
          </div>
          <h1 className="font-display text-[17px] font-bold">{t.errorTitle}</h1>
          <p className="max-w-sm text-sm text-text-dim">{t.errorDescription}</p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => unstable_retry()}
              className="inline-flex h-[42px] items-center justify-center rounded-[var(--radius)] bg-primary px-[18px] text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              {t.retry}
            </button>
            {/* Lien natif (pas next/link) : rechargement complet du layout. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="inline-flex h-[42px] items-center justify-center rounded-[var(--radius)] px-[18px] text-sm font-semibold text-text-dim hover:bg-surface-2 hover:text-text"
            >
              {t.backToFeed}
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
