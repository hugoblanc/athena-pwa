import { authFetch } from "./auth-client";
import { apiGet, ApiError, positiveInt, segment } from "./client";
import { CACHE } from "./config";
import {
  fromContentPage,
  type ContentPage,
  type UnifiedPage,
} from "./pagination";
import { decodeEntities } from "../text";
import type {
  Content,
  ContentLite,
  IdeaComment,
  ShareableContentResponse,
} from "./types";

/** Décode les entités HTML du titre (titres WordPress : `l&rsquo;…`). */
function decodeTitle<T extends { title: string }>(c: T): T {
  return { ...c, title: decodeEntities(c.title) };
}

/** Feed agrégé paginé. `GET /content/last` */
export async function getLastContent(params: {
  page: number;
  size: number;
  terms?: string;
  mediaKeys?: string[];
}): Promise<UnifiedPage<ContentLite>> {
  const res = await apiGet<ContentPage<ContentLite>>("/content/last", {
    query: {
      page: params.page,
      size: params.size,
      terms: params.terms,
      mediaKeys: params.mediaKeys,
    },
    ...CACHE.list,
  });
  const page = fromContentPage(res);
  return { ...page, items: page.items.map(decodeTitle) };
}

/** Détail d'un contenu par son id INTERNE (clé primaire). `GET /content/:id` */
export async function getContent(id: number): Promise<Content> {
  return decodeTitle(
    await apiGet<Content>(`/content/${segment(id)}`, CACHE.detail),
  );
}

/**
 * Résout l'id interne d'un contenu depuis (clé média, `contentId` source).
 * `/content/:id` attend la clé primaire numérique, PAS le `contentId` source
 * (non numérique côté YouTube, et un `contentId` WordPress numérique tombe sur
 * une mauvaise/aucune ligne) → on passe par cet endpoint de résolution.
 * `GET /content/get-id-from-content-id-and-media-key/:key/:contentId`
 */
export async function resolveContentId(
  key: string,
  contentId: string,
): Promise<number> {
  const res = await apiGet<{ id: number }>(
    `/content/get-id-from-content-id-and-media-key/${segment(key)}/${segment(contentId)}`,
    CACHE.detail,
  );
  return res.id;
}

/**
 * Contenus d'un média, paginés via l'API Athena (et NON le site WordPress —
 * corrige la dette CORS de l'audit). `GET /content/mediakey/:key/page/:page`
 */
export async function getContentByMediaKey(
  mediaKey: string,
  page: number,
): Promise<UnifiedPage<Content>> {
  const res = await apiGet<ContentPage<Content>>(
    `/content/mediakey/${segment(mediaKey)}/page/${positiveInt(page, "page")}`,
    CACHE.list,
  );
  const unified = fromContentPage(res);
  return { ...unified, items: unified.items.map(decodeTitle) };
}

/** Métadonnées de partage (OG). `GET /content/get-shareable-content/:key/:contentId` */
export async function getShareableContent(
  key: string,
  contentId: string,
): Promise<ShareableContentResponse> {
  const res = await apiGet<ShareableContentResponse>(
    `/content/get-shareable-content/${segment(key)}/${segment(contentId)}`,
    CACHE.detail,
  );
  return {
    ...res,
    title: decodeEntities(res.title),
    mediaTitle: res.mediaTitle ? decodeEntities(res.mediaTitle) : res.mediaTitle,
  };
}

/**
 * Aperçu de partage tolérant : si l'endpoint d'aperçu échoue (hors 404), on
 * reconstruit l'aperçu depuis le contenu en base. L'endpoint dépend du site
 * WordPress du média en direct (pour `originalUrl`) et tombe en 500 quand ce
 * site est mort ; titre, image et média, eux, sont toujours en base.
 * Le repli n'a pas d'`originalUrl` (chaîne vide : pas de bouton « Source »).
 * Un 404 (contenu inconnu) est relancé tel quel.
 */
export async function getShareableContentOrFallback(
  key: string,
  contentId: string,
): Promise<ShareableContentResponse> {
  try {
    return await getShareableContent(key, contentId);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) throw err;
    const content = await getContent(await resolveContentId(key, contentId));
    return {
      image: content.image,
      title: content.title,
      originalUrl: "",
      mediaTitle: content.metaMedia?.title ?? "",
      mediaType: content.contentType,
      mediaLogoUrl: null,
    };
  }
}

/** URL audio (TTS) d'un contenu. `GET /content/get-audio-content-url-by-id/:id` */
export function getAudioContentUrl(
  id: number | string,
): Promise<ShareableContentResponse> {
  return apiGet(
    `/content/get-audio-content-url-by-id/${segment(id)}`,
    CACHE.detail,
  );
}

// ───────────────────────── Commentaires d'articles ─────────────────────────

/** Commentaires d'un article (lecture publique). `GET /content/:id/comments`. */
export function getContentComments(id: number): Promise<IdeaComment[]> {
  return apiGet<IdeaComment[]>(`/content/${segment(id)}/comments`, CACHE.live);
}

/**
 * Idem, mais authentifié (Bearer) : le serveur pose `isMine` sur les
 * commentaires de l'utilisateur → révèle le bouton « supprimer » côté client.
 */
export function getContentCommentsAuthed(id: number): Promise<IdeaComment[]> {
  return authFetch<IdeaComment[]>(`/content/${segment(id)}/comments`);
}

/** Poste un commentaire (connexion requise). `POST /content/:id/comments`. */
export function postContentComment(
  id: number,
  text: string,
): Promise<IdeaComment> {
  return authFetch<IdeaComment>(`/content/${segment(id)}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
}

/** Supprime un de ses commentaires. `DELETE /content/:id/comments/:commentId`. */
export async function deleteContentComment(
  id: number,
  commentId: number,
): Promise<void> {
  await authFetch(`/content/${segment(id)}/comments/${segment(commentId)}`, {
    method: "DELETE",
  });
}
