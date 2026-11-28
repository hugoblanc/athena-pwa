"use client";

import type { ReactNode } from "react";
import { markValueReached } from "./use-value-reached";

/**
 * Îlot client pour un Server Component : un clic dans `children` compte comme
 * valeur reçue sur la landing de partage. `display: contents` : n'altère pas la
 * mise en page du parent (flex).
 */
export function MarkValueReachedOnClick({ children }: { children: ReactNode }) {
  return (
    <div className="contents" onClickCapture={markValueReached}>
      {children}
    </div>
  );
}
