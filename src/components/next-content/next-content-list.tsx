"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ContentCard } from "@/components/content/content-card";
import { toCardData } from "@/components/feed/feed-utils";
import { FollowMediaButton } from "@/components/notif/follow-media-button";
import { captureProduct } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import { markValueReached } from "@/components/share/use-value-reached";
import type { ContentLite } from "@/lib/api/types";

/** Page d'où part le clic (dimension PostHog `from`). */
export type NextContentFrom = "article" | "share";

/** Partie interactive de `NextContent` : cartes, suivi du média, lien fil. */
export function NextContentList({
  items,
  title,
  seeFeedLabel,
  mediaKey,
  mediaTitle,
  from,
}: {
  items: ContentLite[];
  title: string;
  seeFeedLabel: string;
  mediaKey: string;
  mediaTitle?: string;
  from: NextContentFrom;
}) {
  function trackClick(target: "content" | "feed", position?: number) {
    // Sur la landing de partage, ouvrir un autre contenu = valeur reçue.
    if (from === "share" && target === "content") markValueReached();
    captureProduct("next_content_click", {
      from,
      target,
      position,
      media_key: mediaKey,
    });
  }

  return (
    <section
      className={cn(
        // Sous un article : séparé du corps. Sous la carte de partage : collé
        // à la carte, sans filet (la carte fait déjà office de bloc).
        from === "article" ? "mt-10 border-t border-border pt-6" : "mt-6",
      )}
    >
      {items.length > 0 && (
        <>
          <h2 className="mb-3.5 font-display text-[17px] font-extrabold tracking-[-0.01em]">
            {title}
          </h2>
          <div className="grid gap-3">
            {items.map((c, i) => (
              <div
                key={c.id}
                onClickCapture={() => trackClick("content", i + 1)}
              >
                <ContentCard data={toCardData(c)} />
              </div>
            ))}
          </div>
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <FollowMediaButton mediaKey={mediaKey} mediaTitle={mediaTitle} />
        <Link
          href="/"
          onClick={() => trackClick("feed")}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary outline-none hover:underline focus-visible:underline"
        >
          {seeFeedLabel}
          <ArrowRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
