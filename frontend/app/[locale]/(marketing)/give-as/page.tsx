"use client";

import CommunityGrid from "@/components/give-as/CommunityGrid";
import { useI18n } from "@/locales/client";
import { PublicPage, Container } from "@/components/public-design/Layout";
import { Heart } from "lucide-react";

export default function GiveAsPage() {
  const t = useI18n();
  return (
    <PublicPage className="jf-community-page">
      <section className="jf-collection-hero">
        <Container className="jf-collection-hero-inner">
          <div>
            <p className="jf-eyebrow"><span className="jf-eyebrow-dot" />{t("hero.eyebrow")}</p>
            <h1>{t("giveAs.title")}</h1>
            <p className="jf-lead">{t("giveAs.intro")}</p>
          </div>
          <div className="jf-community-motif" aria-hidden="true"><Heart size={82} strokeWidth={1.3} /></div>
        </Container>
      </section>
      <section className="jf-section jf-community-choices" aria-label={t("giveAs.title")}>
        <Container><CommunityGrid /></Container>
      </section>
    </PublicPage>
  );
}
