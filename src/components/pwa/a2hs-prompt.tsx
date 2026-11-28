"use client";

import { Download, Share, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/lib/use-hydrated";
import { isIOS, isStandalone } from "@/lib/pwa";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Invite à installer la PWA (« Ajouter à l'écran d'accueil »).
 * Clé pour activer le Web Push sur iOS (PWA installée requise, 16.4+).
 * - Android/Chrome : utilise `beforeinstallprompt`.
 * - iOS Safari : affiche les instructions manuelles (pas d'API d'install).
 */
export function A2HSPrompt({ onClose }: { onClose?: () => void }) {
  const hydrated = useHydrated();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    const onBip = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  // Visible quand l'install est possible : invite native capturée, ou iOS (pas
  // d'event, on montre les instructions). Jamais dans la PWA installée.
  const visible =
    hydrated && !closed && !isStandalone() && (deferred !== null || isIOS());
  if (!visible) return null;

  function close() {
    setClosed(true);
    onClose?.();
  }

  return (
    <div className="rounded-[var(--radius)] border border-border bg-surface p-4 shadow-elev-1">
      <div className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-primary/15 text-primary">
          <Download className="size-5" />
        </div>
        <div className="flex-1">
          <h3 className="font-display text-[15px] font-bold">
            Installer Athena
          </h3>
          {isIOS() && !deferred ? (
            <p className="mt-1 text-[13px] text-text-dim">
              Touchez <Share className="inline size-4 align-text-bottom" /> puis
              « Sur l&apos;écran d&apos;accueil » pour installer l&apos;app et
              activer les notifications.
            </p>
          ) : (
            <p className="mt-1 text-[13px] text-text-dim">
              Installez l&apos;app pour un accès rapide et les notifications.
            </p>
          )}
          {deferred && (
            <Button
              size="sm"
              className="mt-3"
              onClick={async () => {
                await deferred.prompt();
                await deferred.userChoice;
                close();
              }}
            >
              Installer
            </Button>
          )}
        </div>
        <button aria-label="Fermer" onClick={close} className="text-text-faint hover:text-text">
          <X className="size-[18px]" />
        </button>
      </div>
    </div>
  );
}
