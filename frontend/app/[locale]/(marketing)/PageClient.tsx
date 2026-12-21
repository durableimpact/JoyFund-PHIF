"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import Image from "next/image";
import { useI18n } from "@/locales/client";
import {
  ArrowRight, ChevronDown, Heart, Sparkles, ShieldCheck, Smartphone,
  Users, Globe2, HandHeart, ClipboardCheck, TrendingUp, Hospital,
} from "lucide-react";
import Navbar from "@/components/shared/Navbar";
import CampaignCard from "@/components/shared/CampaignCard";
import { listCampaigns, getPlatformStats } from "@/actions/campaigns";
import { SHARE_A_DRINK_CAMPAIGN_ID } from "@/lib/share-a-drink";
import { useState } from "react";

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
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const { data: campaignsResponse, isLoading: campaignsLoading } = useQuery({
    queryKey: ["campaigns"],
    queryFn: async () =>
      await listCampaigns({
        status: "ACTIVE",
        is_public: true,
        is_active: true,
        min_progress_percentage: 0,
      }),
  });

  const { data: stats } = useQuery({
    queryKey: ["platform-stats"],
    queryFn: async () => await getPlatformStats(),
    initialData: { lives_supported: 0, active_campaigns: 0, total_raised: "0" },
  });

  const activeCampaigns = (campaignsResponse?.results || []).slice(0, 3);
  const modelCards = [
    { Icon: ClipboardCheck, title: t("model.card.verified"), description: t("model.card.verifiedDesc") },
    { Icon: Hospital, title: t("model.card.hospital"), description: t("model.card.hospitalDesc") },
    { Icon: Globe2, title: t("model.card.diaspora"), description: t("model.card.diasporaDesc") },
    { Icon: TrendingUp, title: t("model.card.impact"), description: t("model.card.impactDesc") },
  ];

  return (
    <div className="jf-home">
      <Navbar />
      <main>
      <section className="jf-home-hero">
        <div className="jf-container jf-hero-grid">
          <div className="jf-hero-copy">
            <p className="jf-eyebrow jf-hero-eyebrow">{t("hero.eyebrow")}</p>
            <h1>{t("hero.title")}</h1>
            <p className="jf-hero-description">{t("hero.subtitle")}</p>
            <div className="jf-hero-actions">
              <Link href="/dashboard/donor/campaigns/create" className="jf-button jf-button-light">
                {t("hero.startCampaign")} <Sparkles size={18} aria-hidden />
              </Link>
              <Link href={`/campaign/${SHARE_A_DRINK_CAMPAIGN_ID}`} className="jf-button jf-button-outline">
                {t("hero.shareADrink")}
              </Link>
              <Link href="/give-as" className="jf-button jf-button-outline">
                {t("hero.giveAs")} <ArrowRight size={17} aria-hidden />
              </Link>
            </div>
          </div>
          <div className="jf-hero-art">
            <Image src="/assets/images/joyfund-hero-image.png" alt="" fill preload sizes="(max-width: 767px) 100vw, 52vw" className="jf-hero-image" />
          </div>
        </div>
      </section>
      <div className="jf-container jf-stats-wrap">
        <div className="jf-stats">
          {[
            { value: stats?.lives_supported, label: t("hero.stats.livesSupported"), Icon: Heart },
            { value: stats?.active_campaigns, label: t("hero.stats.activeCampaigns"), Icon: Users },
            { value: stats?.total_raised, label: t("hero.stats.totalRaised"), Icon: HandHeart },
          ].map(({ value, label, Icon }) => (
            <div key={label} className="jf-stat">
              <span className="jf-icon"><Icon size={24} aria-hidden /></span>
              <div><strong>{value}</strong><span>{label}</span></div>
            </div>
          ))}
        </div>
      </div>

      <section id="make-an-impact" className="jf-section jf-how">
        <div className="jf-container">
          <h2 className="jf-section-title">{t("how.title")}</h2>
          <div className="jf-how-grid">
            <div className="jf-how-photo">
              <Image src="/assets/images/how-joyfund-works-pic.jpeg" alt={t("how.title")} fill sizes="(max-width: 900px) 100vw, 40vw" />
            </div>
            <div className="jf-steps">
              {stepKeys.map((key, i) => (
                <article key={key} className="jf-step">
                  <span className="jf-step-index" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
                  <div><h3>{t(`how.${key}.title`)}</h3><p>{t(`how.${key}.desc1`)}</p></div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="jf-section jf-why">
        <div className="jf-container">
          <h2 className="jf-section-title">{t("features.title")}</h2>
          <div className="jf-grid-three">
            {whyKeys.map((key, i) => {
              const Icon = whyIcons[i];
              return (
                <article className="jf-feature" key={key}>
                  <span className="jf-icon"><Icon size={25} aria-hidden /></span>
                  <h3>{t(`why.${key}.title`)}</h3>
                  <p>{t(`why.${key}.desc`)}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="jf-section jf-campaigns">
        <div className="jf-container">
          <div className="jf-section-heading">
            <div><h2 className="jf-section-title">{t("campaigns.activeTitle")}</h2><p>{t("campaigns.activeSubtitle")}</p></div>
            <Link href="/explore" className="jf-text-link">{t("campaigns.seeAll")} <ArrowRight size={18} aria-hidden /></Link>
          </div>
          <div className="jf-grid-three" aria-busy={campaignsLoading}>
            {activeCampaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
          </div>
        </div>
      </section>

      <section className="jf-section jf-model">
        <div className="jf-container jf-model-grid">
          <div className="jf-model-copy">
            <p className="jf-eyebrow">{t("model.label")}</p>
            <h2 className="jf-section-title">{t("model.title")}</h2>
            <p>{t("model.desc1")}</p><p>{t("model.desc2")}</p>
            <div className="jf-model-badges">
              <span><Smartphone size={16} aria-hidden />{t("model.badge.momo")}</span>
              <span><ClipboardCheck size={16} aria-hidden />{t("model.badge.vouchers")}</span>
              <span><ShieldCheck size={16} aria-hidden />{t("model.badge.transparency")}</span>
            </div>
          </div>
          <div className="jf-model-cards">
            {modelCards.map(({ Icon, title, description }) => (
              <article key={title} className="jf-model-card"><Icon size={30} aria-hidden /><h3>{title}</h3><p>{description}</p></article>
            ))}
          </div>
        </div>
      </section>

      <section className="jf-section jf-faq">
        <div className="jf-container jf-faq-grid">
          <div>
            <h2 className="jf-section-title">{t("support.page.faq.title")}</h2>
            <p>{t("support.page.faq.subtitle")}</p>
          </div>
          <div className="jf-faq-list">
            {supportFaqKeys.map(([questionKey, answerKey], i) => (
              <div key={questionKey} className="jf-faq-item">
                <button type="button" aria-expanded={openFaq === i} aria-controls={`jf-faq-${i}`} onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                  <span>{t(questionKey)}</span><ChevronDown size={20} aria-hidden />
                </button>
                <div id={`jf-faq-${i}`} hidden={openFaq !== i}><p>{t(answerKey)}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="jf-section jf-final-cta">
        <div className="jf-container">
          <div className="jf-cta-inner">
            <div><h2>{t("cta.title")}</h2><p>{t("cta.subtitle")}</p></div>
            <Link href="/dashboard/donor/campaigns/create" className="jf-button jf-button-light">
              {t("cta.button")} <Heart size={18} aria-hidden />
            </Link>
          </div>
        </div>
      </section>
      </main>
    </div>
  );
}
