"use client";

import { captureProduct, trackFeature } from "@/lib/analytics";
import { auth } from "@/lib/firebase";
import { isStandalone } from "@/lib/pwa";
import { API_BASE_URL } from "./config";

/** Clé VAPID publique (injectée au build). */
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

/**
 * POST vers /push/* avec Bearer Firebase SI l'utilisateur est connecté, sinon
 * anonyme. `/push/subscribe` est en @OptionalAuth côté API : un visiteur non
 * connecté peut s'abonner (opt-in depuis un lien partagé).
 */
async function pushPost(path: string, body: unknown): Promise<void> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const user = auth?.currentUser;
  if (user) {
    try {
      headers.Authorization = `Bearer ${await user.getIdToken()}`;
    } catch {
      /* token indisponible : on poursuit en anonyme */
    }
  }
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Push ${path}: ${res.status}`);
}

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

/** Raison d'échec de l'activation des notifications (tracée et affichée). */
export type PushFailureReason =
  | "unsupported" // pas de Service Worker / PushManager / Notification
  | "no_vapid" // clé publique absente du build
  | "denied" // permission refusée (ou bloquée auparavant)
  | "dismissed" // fenêtre de permission fermée sans choix
  | "sw_unavailable" // service worker jamais prêt
  | "subscribe_failed" // pushManager.subscribe a échoué
  | "server_error"; // l'API a refusé l'abonnement ou le suivi

export class PushEnableError extends Error {
  constructor(
    public reason: PushFailureReason,
    cause?: unknown,
  ) {
    super(`Activation des notifications impossible : ${reason}`, { cause });
    this.name = "PushEnableError";
  }
}

/** Délai max d'attente du service worker (sinon `ready` peut ne jamais résoudre). */
const SW_READY_TIMEOUT_MS = 10_000;

function serviceWorkerReady(): Promise<ServiceWorkerRegistration> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), SW_READY_TIMEOUT_MS),
    ),
  ]);
}

/** Exécute une étape ; tout échec devient une `PushEnableError(reason)`. */
async function step<T>(reason: PushFailureReason, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof PushEnableError) throw err;
    throw new PushEnableError(reason, err);
  }
}

/** Trace l'échec dans PostHog puis le relance (les appelants décident de l'UI). */
function reportFailure(err: unknown): never {
  const failure =
    err instanceof PushEnableError
      ? err
      : new PushEnableError("subscribe_failed", err);
  const cause = failure.cause;
  captureProduct("notif_enable_failed", {
    reason: failure.reason,
    detail: cause instanceof Error ? cause.message.slice(0, 200) : undefined,
    permission:
      typeof Notification === "undefined" ? "unsupported" : Notification.permission,
    standalone: isStandalone(),
  });
  throw failure;
}

/** Options d'abonnement. */
export interface SubscribeOptions {
  /**
   * Recevoir les nouveaux contenus de TOUS les médias (interrupteur des
   * réglages, opt-in sans média). Absent = l'API garde la valeur existante :
   * le bouton Suivre réabonne sans ce champ et ne retire donc pas le global.
   */
  global?: boolean;
}

async function doSubscribe({ global }: SubscribeOptions): Promise<PushSubscription> {
  if (!isPushSupported()) throw new PushEnableError("unsupported");
  if (!VAPID_PUBLIC_KEY) throw new PushEnableError("no_vapid");

  // Permission demandée explicitement (Safari l'exige ; ailleurs, on obtient
  // une raison précise au lieu d'une exception opaque de `subscribe`).
  const permission = await step("denied", () => Notification.requestPermission());
  if (permission === "denied") throw new PushEnableError("denied");
  if (permission !== "granted") throw new PushEnableError("dismissed");

  const reg = await step("sw_unavailable", serviceWorkerReady);
  const sub = await step("subscribe_failed", async () => {
    const existing = await reg.pushManager.getSubscription();
    return (
      existing ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      }))
    );
  });
  await step("server_error", () =>
    pushPost("/push/subscribe", {
      ...sub.toJSON(),
      ...(global ? { global: true } : {}),
    }),
  );
  return sub;
}

/**
 * Abonne l'appareil au push : demande la permission, crée la PushSubscription,
 * puis l'enregistre côté serveur (lié au user Firebase). Renvoie la subscription.
 * Lève une `PushEnableError` (déjà tracée `notif_enable_failed`) en cas d'échec.
 */
export async function subscribeToPush(
  options: SubscribeOptions = {},
): Promise<PushSubscription> {
  try {
    const sub = await doSubscribe(options);
    trackFeature("notif_enable");
    return sub;
  } catch (err) {
    reportFailure(err);
  }
}

/** Désabonne l'appareil (local + serveur). */
export async function unsubscribeFromPush(): Promise<void> {
  const reg = await serviceWorkerReady();
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  await pushPost("/push/unsubscribe", { endpoint: sub.endpoint });
  await sub.unsubscribe();
  trackFeature("notif_disable");
}

export async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  // Borné : sans service worker enregistré, `ready` ne résout jamais et
  // l'interrupteur des réglages resterait désactivé indéfiniment.
  const reg = await serviceWorkerReady();
  return reg.pushManager.getSubscription();
}

// ───────────────────────── Suivi par média (ciblage notifs) ─────────────────
// Miroir local des médias suivis : état UI instantané + offline-safe. La source
// de vérité reste le serveur (table push_follow), synchronisée à chaque action.
const FOLLOWS_KEY = "athena.notif.follows";

export function getFollowedKeys(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(FOLLOWS_KEY);
    return new Set<string>(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function persistFollowed(keys: Set<string>) {
  try {
    window.localStorage.setItem(FOLLOWS_KEY, JSON.stringify([...keys]));
  } catch {
    /* quota / mode privé : l'état serveur fait foi */
  }
}

/** Suivre un média (requiert un abonnement push déjà créé). */
export async function followMedia(mediaKey: string): Promise<void> {
  const sub = await currentPushSubscription();
  if (!sub) throw new Error("Pas d'abonnement push");
  await pushPost("/push/follow", { endpoint: sub.endpoint, mediaKey });
  const next = getFollowedKeys();
  next.add(mediaKey);
  persistFollowed(next);
}

/** Ne plus suivre un média. */
export async function unfollowMedia(mediaKey: string): Promise<void> {
  const sub = await currentPushSubscription();
  if (sub) {
    await pushPost("/push/unfollow", { endpoint: sub.endpoint, mediaKey });
  }
  const next = getFollowedKeys();
  next.delete(mediaKey);
  persistFollowed(next);
}

/**
 * Active les notifs si besoin (permission + abonnement) PUIS suit le média.
 * Utilisé par l'opt-in et le bouton « Suivre ». Lève si la permission est
 * refusée ou le push indisponible.
 */
export async function enableAndFollow(mediaKey: string): Promise<void> {
  await subscribeToPush();
  try {
    await followMedia(mediaKey);
  } catch (err) {
    reportFailure(new PushEnableError("server_error", err));
  }
}
