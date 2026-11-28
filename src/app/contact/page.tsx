import type { Metadata } from "next";
import { Lightbulb, Mail } from "lucide-react";
import Link from "next/link";
import { StaticPageLayout } from "@/components/static/static-page-layout";

const CONTACT_EMAIL = "hugoblanc.blend@gmail.com";

const linkChipClass =
  "inline-flex h-9 items-center gap-2 rounded-[var(--radius)] border border-border bg-surface-2 px-3.5 text-[13px] font-semibold text-text no-underline transition-colors hover:border-text-faint [&_svg]:size-[18px]";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contacter l'équipe d'Athena : e-mail, et la roadmap pour signaler un problème ou proposer une amélioration ou un média.",
};

export default function ContactPage() {
  return (
    <StaticPageLayout
      title="Contact"
      intro="Une question, un problème, une demande d'ajout de média ou un signalement éditorial ? Voici comment nous joindre."
    >
      <h2>Par e-mail</h2>
      <p>
        Écrivez-nous directement, nous répondons dès que possible :{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>Idées et bugs</h2>
      <p>
        Vous pouvez signaler un bug, proposer un média ou une amélioration et
        voter pour les idées des autres directement dans Athena, sur la
        roadmap.
      </p>

      <div className="mt-4 flex flex-wrap gap-2.5">
        <a href={`mailto:${CONTACT_EMAIL}`} className={linkChipClass}>
          <Mail />
          {CONTACT_EMAIL}
        </a>
        <Link href="/roadmap" className={linkChipClass}>
          <Lightbulb />
          Proposer une idée
        </Link>
      </div>

      <h2>Éditeur</h2>
      <p>
        Athena est édité par Hugo Blanc. Pour toute question relative aux
        contenus agrégés ou à la confidentialité, l&apos;e-mail ci-dessus est le
        point de contact de référence.
      </p>
    </StaticPageLayout>
  );
}
