"use client";

import { useEffect, useState } from "react";

/** Temps de lecture cumulé, onglet visible, avant de considérer la valeur reçue. */
const VISIBLE_READ_MS = 8000;
/** Pas de mesure du temps visible. */
const TICK_MS = 500;
/** Interactions qui prouvent qu'un humain est là. */
const HUMAN_EVENTS = [
  "scroll",
  "pointerdown",
  "keydown",
  "touchstart",
] as const;

/**
 * Détecte le moment où un visiteur a réellement « consommé » la valeur d'une
 * page d'atterrissage de partage : **8 s de lecture onglet visible ET au moins
 * une interaction humaine** (scroll, toucher, clic, touche). One-shot.
 *
 * Pourquoi les deux : un simple minuteur était atteint par les préchargements
 * Facebook (sessions sans aucun clic), et un scroll ou un clic isolé ne prouve
 * pas une lecture. Le temps ne court que pendant que la page est visible.
 *
 * Sert à ne révéler les CTA (re-partage) qu'APRÈS la valeur reçue, et à
 * émettre `value_reached`.
 */
export function useValueReached(): { reached: boolean } {
  const [reached, setReached] = useState(false);

  useEffect(() => {
    if (reached) return;
    let visibleMs = 0;
    let interacted = false;

    const onHuman = () => {
      interacted = true;
    };
    for (const ev of HUMAN_EVENTS) {
      window.addEventListener(ev, onHuman, { passive: true, once: true });
    }

    const tick = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      visibleMs += TICK_MS;
      if (visibleMs >= VISIBLE_READ_MS && interacted) setReached(true);
    }, TICK_MS);

    return () => {
      window.clearInterval(tick);
      for (const ev of HUMAN_EVENTS) window.removeEventListener(ev, onHuman);
    };
  }, [reached]);

  return { reached };
}
