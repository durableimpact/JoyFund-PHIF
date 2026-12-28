"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import Image from "next/image";
import { useI18n, useCurrentLocale } from "@/locales/client";
import {
  ArrowRight, Heart, Sparkles, ShieldCheck, Smartphone,
  Users, Globe2, HandHeart, ClipboardCheck, TrendingUp, Hospital,
} from "lucide-react";
import CampaignCard from "@/components/shared/CampaignCard";
import { listCampaigns, getPlatformStats } from "@/actions/campaigns";
import { SHARE_A_DRINK_CAMPAIGN_ID } from "@/lib/share-a-drink";
import { PublicPage, Container, Section, SectionHeading, ActionLink, CallToAction } from "@/components/public-design/Layout";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";

const stepKeys = ["step1", "step2", "step3", "step4", "step5", "step6"] as const;
const whyKeys = ["philanthropy", "verified", "provider", "transparent", "community", "targeted"] as const;
const whyIcons = [HandHeart, ShieldCheck, Hospital, TrendingUp, Users, Heart] as const;
const supportFaqKeys = [
  ["support.page.faq.q1", "support.page.faq.a1"],
  ["support.page.faq.q2", "support.page.faq.a2"],
  ["support.page.faq.q3", "support.page.faq.a3"],
  ["support.page.faq.q4", "support.page.faq.a4"],
  ["support.page.faq.q5", "support.page.faq.a5"],
  ["support.page.faq.q6", "support.page.faq.a6"],
  ["support.page.faq.q7", "support.page.faq.a7"],
  ["support.page.faq.q8", "support.page.faq.a8"],
  ["support.page.faq.q9", "support.page.faq.a9"],
  ["support.page.faq.q10", "support.page.faq.a10"],
] as const;

export default function HomePage() {
  const t = useI18n();
  const locale = useCurrentLocale();
  const { data: campaignsResponse, isLoading: campaignsLoading, isError: campaignsError } = useQuery({
    queryKey: ["campaigns"],
    queryFn: async () =>
      await listCampaigns({ status: "ACTIVE", is_public: true, is_active: true, min_progress_percentage: 0 }),
  });
  const { data: stats, isPending: statsPending, isError: statsError } = useQuery({
    queryKey: ["platform-stats"],
    queryFn: async () => await getPlatformStats(),
  });
  const activeCampaigns = (campaignsResponse?.results || []).slice(0, 3);
  const formatMetric = (value: number | string | undefined) => {
    if (value === undefined || value === null || !Number.isFinite(Number(value))) return "—";
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(Number(value));
  };
  const modelItems = [
    { Icon: ClipboardCheck, title: t("model.card.verified"), description: t("model.card.verifiedDesc") },
    { Icon: Hospital, title: t("model.card.hospital"), description: t("model.card.hospitalDesc") },
    { Icon: Globe2, title: t("model.card.diaspora"), description: t("model.card.diasporaDesc") },
    { Icon: TrendingUp, title: t("model.card.impact"), description: t("model.card.impactDesc") },
  ];

  return (
    <PublicPage className="jf-redesign-home">
      <section className="jf-organic-hero">
        <Container className="jf-organic-hero-inner">
          <div className="jf-organic-copy">
            <p className="jf-eyebrow"><span className="jf-eyebrow-dot" />{t("hero.eyebrow")}</p>
            <h1>{t("hero.title")}</h1>
            <p className="jf-lead">{t("hero.subtitle")}</p>
            <div className="jf-action-row">
              <ActionLink href="/dashboard/donor/campaigns/create">{t("hero.startCampaign")} <Sparkles size={18} aria-hidden /></ActionLink>
              <ActionLink href={`/campaign/${SHARE_A_DRINK_CAMPAIGN_ID}`} variant="secondary">{t("hero.shareADrink")}</ActionLink>
              <ActionLink href="/give-as" variant="secondary">{t("hero.giveAs")} <ArrowRight size={17} aria-hidden /></ActionLink>
            </div>
          </div>
          <div className="jf-organic-art" aria-hidden="true">
            <div className="jf-hero-blob" />
            <div className="jf-hero-loop" />
            <div className="jf-hero-sun" />
            <div className="jf-hero-person">
              <Image src="/assets/images/joyfund-hero-image.png" alt="" fill preload sizes="(max-width: 767px) 100vw, 720px" />
            </div>
          </div>
        </Container>
      </section>
      <div className="jf-impact-strip">
        <Container>
          <dl className="jf-impact-values" aria-busy={statsPending}>
            {[
              { value: stats?.lives_supported, label: t("hero.stats.livesSupported"), Icon: Heart },
              { value: stats?.active_campaigns, label: t("hero.stats.activeCampaigns"), Icon: Users },
              { value: stats?.total_raised, label: t("hero.stats.totalRaised"), Icon: HandHeart },
            ].map(({ value, label, Icon }) => (
              <div key={label} className="jf-impact-value">
                <Icon size={23} aria-hidden />
                <div><dt>{label}</dt><dd>{formatMetric(value)}</dd></div>
              </div>
            ))}
          </dl>
          {statsError && !stats && <p className="jf-data-note" role="status">{locale === "fr" ? "Données temporairement indisponibles." : "Figures temporarily unavailable."}</p>}
        </Container>
      </div>

      <Section id="make-an-impact">
        <SectionHeading title={t("how.title")} />
        <div className="jf-process-layout">
          <div className="jf-process-photo">
            <Image src="/assets/images/how-joyfund-works-pic.jpeg" alt={t("how.title")} fill sizes="(max-width: 767px) 92vw, 36vw" />
          </div>
          <ol className="jf-process-grid">
            {stepKeys.map((key, i) => (
              <li key={key}><span className="jf-sequence-number" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span><div><h3>{t(`how.${key}.title`)}</h3><p>{t(`how.${key}.desc1`)}</p></div></li>
            ))}
          </ol>
        </div>
      </Section>

      <Section tone="soft" className="jf-why-section">
        <SectionHeading title={t("features.title")} description={t("features.subtitle") || undefined} />
        <ul className="jf-feature-list">
          {whyKeys.map((key, i) => {
            const Icon = whyIcons[i];
            return <li key={key}><span className="jf-feature-icon"><Icon size={25} aria-hidden /></span><div><h3>{t(`why.${key}.title`)}</h3><p>{t(`why.${key}.desc`)}</p></div></li>;
          })}
        </ul>
      </Section>

      <Section>
        <SectionHeading title={t("campaigns.activeTitle")} description={t("campaigns.activeSubtitle")} action={
          <Link href={`/${locale}/explore`} className="jf-inline-link">{t("campaigns.seeAll")} <ArrowRight size={18} aria-hidden /></Link>
        } />
        <div className="jf-campaign-grid" aria-busy={campaignsLoading}>
          {campaignsLoading ? Array.from({length: 3}, (_, i) => <div key={i} className="jf-campaign-placeholder" aria-hidden="true" />) :
            activeCampaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
        </div>
        {!campaignsLoading && !activeCampaigns.length && <p className="jf-data-note" role="status">{campaignsError
          ? (locale === "fr" ? "Campagnes temporairement indisponibles." : "Campaigns temporarily unavailable.")
          : (locale === "fr" ? "Aucune campagne active à afficher." : "No active campaigns to display.")}</p>}
      </Section>

      <Section tone="dark" className="jf-model-section">
        <div className="jf-model-composition">
          <div>
            <p className="jf-eyebrow">{t("model.label")}</p>
            <h2 className="jf-section-title">{t("model.title")}</h2>
            <div className="jf-prose"><p>{t("model.desc1")}</p><p>{t("model.desc2")}</p></div>
            <ul className="jf-model-chips">
              <li><Smartphone size={17} aria-hidden />{t("model.badge.momo")}</li>
              <li><ClipboardCheck size={17} aria-hidden />{t("model.badge.vouchers")}</li>
              <li><ShieldCheck size={17} aria-hidden />{t("model.badge.transparency")}</li>
            </ul>
          </div>
          <ul className="jf-feature-list jf-model-list">
            {modelItems.map(({ Icon, title, description }) => <li key={title}><Icon size={26} aria-hidden /><div><h3>{title}</h3><p>{description}</p></div></li>)}
          </ul>
        </div>
      </Section>

      <Section className="jf-faq-section">
        <div className="jf-faq-composition">
          <SectionHeading title={t("support.page.faq.title")} description={t("support.page.faq.subtitle")} />
          <Accordion defaultValue={["0"]} className="jf-accordion">
            {supportFaqKeys.map(([questionKey, answerKey], i) =>
              <AccordionItem key={questionKey} value={String(i)} className="jf-accordion-item">
                <AccordionTrigger className="jf-accordion-trigger">{t(questionKey)}</AccordionTrigger>
                <AccordionContent className="jf-accordion-answer"><p>{t(answerKey)}</p></AccordionContent>
              </AccordionItem>)}
          </Accordion>
        </div>
      </Section>
      <Section className="jf-final-section">
        <CallToAction title={t("cta.title")} description={t("cta.subtitle")}>
          <ActionLink href="/dashboard/donor/campaigns/create" variant="light">{t("cta.button")} <Heart size={18} aria-hidden /></ActionLink>
        </CallToAction>
      </Section>
    </PublicPage>
  );
}
