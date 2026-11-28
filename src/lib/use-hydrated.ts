"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * `false` au rendu serveur et pendant l'hydratation, `true` ensuite. Permet de
 * lire les API navigateur (localStorage, matchMedia, Notification…) pendant le
 * rendu sans décalage d'hydratation, au lieu d'un `setState` dans un effet.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
