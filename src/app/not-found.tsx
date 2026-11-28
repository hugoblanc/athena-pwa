import { SearchX } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/** 404 générique (route inconnue ou `notFound()` sans not-found plus proche). */
export default async function NotFound() {
  const t = await getTranslations("errors");
  return (
    <div className="mx-auto max-w-[640px] px-5 pt-4 lg:px-8 lg:pt-8">
      <EmptyState
        icon={SearchX}
        title={t("notFoundTitle")}
        description={t("notFoundDescription")}
        action={
          <Button nativeButton={false} render={<Link href="/" />}>
            {t("backToFeed")}
          </Button>
        }
      />
    </div>
  );
}
