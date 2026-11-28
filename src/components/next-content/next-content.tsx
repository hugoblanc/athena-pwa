import { getTranslations } from "next-intl/server";
import { getLastContent } from "@/lib/api/content";
import type { ContentLite } from "@/lib/api/types";
import { NextContentList, type NextContentFrom } from "./next-content-list";

/** Nombre de contenus proposés. */
const COUNT = 3;

/** Contenus récents du média, hors contenu courant. Tolérant : [] si l'API échoue. */
async function loadNext(
  mediaKey: string,
  excludeContentId: string,
): Promise<ContentLite[]> {
  try {
    const page = await getLastContent({
      page: 1,
      size: COUNT + 1,
      mediaKeys: [mediaKey],
    });
    return page.items
      .filter((c) => c.contentId !== excludeContentId)
      .slice(0, COUNT);
  } catch {
    return [];
  }
}

/**
 * « À lire aussi » sous un article ou une landing de partage : 3 contenus
 * récents du même média, le bouton « Suivre » du média et un lien vers le fil.
 * Donne une suite à la lecture au lieu d'un cul-de-sac. Server Component ;
 * l'interactivité (suivi, mesure des clics) vit dans `NextContentList`.
 * À monter sous `<Suspense>` pour ne pas retarder le contenu principal.
 */
export async function NextContent({
  mediaKey,
  mediaTitle,
  excludeContentId,
  from,
}: {
  mediaKey: string;
  mediaTitle?: string;
  excludeContentId: string;
  from: NextContentFrom;
}) {
  const [items, t] = await Promise.all([
    loadNext(mediaKey, excludeContentId),
    getTranslations("nextContent"),
  ]);
  const media = mediaTitle?.trim();

  return (
    <NextContentList
      items={items}
      title={media ? t("title", { media }) : t("titleNoMedia")}
      seeFeedLabel={t("seeFeed")}
      mediaKey={mediaKey}
      mediaTitle={media}
      from={from}
    />
  );
}
