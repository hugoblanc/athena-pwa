"use client";

import { useEffect, useRef, useState } from "react";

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

/** Événement DOM qui signale un clic de lecture à la landing montée. */
const VALUE_REACHED_EVENT = "athena:value-reached";

/**
 * Signale explicitement la valeur reçue (clic de lecture). No-op hors de la
 * landing de partage : seul `useValueReached` écoute cet événement. Appelé
 * pendant le clic, avant la navigation.
 */
export function markValueReached(): void {
  window.dispatchEvent(new Event(VALUE_REACHED_EVENT));
}

/**
 * Détecte le moment où un visiteur a réellement « consommé » la valeur d'une
 * page d'atterrissage de partage : **8 s de lecture onglet visible ET au moins
 * une interaction humaine** (scroll, toucher, clic, touche). One-shot.
 *
 * Pourquoi les deux : un simple minuteur était atteint par les préchargements
 * Facebook (sessions sans aucun clic), et un scroll ou un clic isolé ne prouve
 * pas une lecture. Le temps ne court que pendant que la page est visible.
 *
 * Un clic de lecture (« Lire l'article », carte « À lire aussi ») compte aussi,
 * sans attendre les 8 s : voir `markValueReached()`.
 *
 * Sert à ne révéler les CTA (re-partage) qu'APRÈS la valeur reçue. `onReached`
 * est appelé une seule fois, de façon SYNCHRONE au moment où la valeur est
 * atteinte : un clic qui navigue démonte la landing juste après, un effet
 * déclenché sur `reached` ne partirait jamais.
 */
export function useValueReached(onReached: () => void): { reached: boolean } {
  const [reached, setReached] = useState(false);
  const done = useRef(false);
  const onReachedRef = useRef(onReached);

  useEffect(() => {
    onReachedRef.current = onReached;
  }, [onReached]);

  useEffect(() => {
    if (done.current) return;
    const mark = () => {
      if (done.current) return;
      done.current = true;
      onReachedRef.current();
      setReached(true);
    };
    window.addEventListener(VALUE_REACHED_EVENT, mark);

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
      if (visibleMs >= VISIBLE_READ_MS && interacted) mark();
    }, TICK_MS);

    return () => {
      window.removeEventListener(VALUE_REACHED_EVENT, mark);
      window.clearInterval(tick);
      for (const ev of HUMAN_EVENTS) window.removeEventListener(ev, onHuman);
    };
  }, []);

  return { reached };
}
