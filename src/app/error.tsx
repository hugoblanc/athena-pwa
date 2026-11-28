"use client";

import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import posthog from "posthog-js";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * Frontière d'erreur par défaut (sous le layout racine : shell et i18n restent
 * disponibles). Les erreurs captées ici n'atteignent pas `window.onerror` :
 * on les remonte explicitement à PostHog.
 */
export default function AppError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const t = useTranslations("errors");

  useEffect(() => {
    if (posthog.__loaded) posthog.captureException(error, { boundary: "app" });
  }, [error]);

  return (
    <div className="mx-auto max-w-[640px] px-5 pt-4 lg:px-8 lg:pt-8">
      <EmptyState
        icon={AlertTriangle}
        title={t("errorTitle")}
        description={t("errorDescription")}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Button onClick={() => unstable_retry()}>{t("retry")}</Button>
            <Button
              variant="ghost"
              nativeButton={false}
              render={<Link href="/" />}
            >
              {t("backToFeed")}
            </Button>
          </div>
        }
      />
    </div>
  );
}
