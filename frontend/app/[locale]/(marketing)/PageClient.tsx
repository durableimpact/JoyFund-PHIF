"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import Image from "next/image";
import { useI18n } from "@/locales/client";
import {
  Heart,
  ChevronRight,
  ClipboardCheck,
  Hospital,
  Globe2,
  TrendingUp,
  Users,
  ShieldCheck,
  HandHeart,
  Building2,
} from "lucide-react";
import "@/components/public-ui/public.css";
import { useCurrentLocale } from "@/locales/client";
import Impact from "@/components/public-ui/Impact";
import Navbar from "@/components/shared/Navbar";
import CampaignCard from "@/components/shared/CampaignCard";
import Reveal from "@/components/shared/Reveal";
import { listCampaigns, getPlatformStats } from "@/actions/campaigns";
import { SHARE_A_DRINK_CAMPAIGN_ID } from "@/lib/share-a-drink";
const stepKeys = [
  "step1",
  "step2",
  "step3",
  "step4",
  "step5",
  "step6",
] as const;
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

const whyJoyFundFeatureKeys = [
  "philanthropy",
  "verified",
  "provider",
  "transparent",
  "community",
  "targeted",
] as const;

export default function HomePage() {
  const t = useI18n();

  const locale = useCurrentLocale();
  const unavailable = locale === "fr" ? "Indisponible" : "Unavailable";
  const icons = [
    Heart,
    ShieldCheck,
    Hospital,
    ClipboardCheck,
    Users,
    HandHeart,
  ];
  // Fetch campaigns with React Query
  const {
    data: campaignsResponse,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["campaigns"],
    queryFn: async () =>
      await listCampaigns({
        status: "ACTIVE",
        is_public: true,
        is_active: true,
        min_progress_percentage: 0,
      }),
  });

  const stats = useQuery({
    queryKey: ["platform-stats"],
    queryFn: getPlatformStats,
  });
  const campaigns = campaignsResponse?.results?.slice(0, 3);
  return (
    <div className="jf home">
      <Navbar publicUI />
      <section className="intro">
        <div className="frame">
          <div className="pitch">
            <strong>{t("hero.eyebrow")}</strong>
            <h1>{t("hero.title")}</h1>
            <p>{t("hero.subtitle")}</p>
            <div className="actions">
              <Link href="/dashboard/donor/campaigns/create">
                {t("hero.startCampaign")}
              </Link>
              <Link href={`/campaign/${SHARE_A_DRINK_CAMPAIGN_ID}`}>
                {t("hero.shareADrink")}
              </Link>
              <Link href="/give-as">{t("hero.giveAs")}</Link>
            </div>
          </div>
          <div className="portrait">
            <Image
              src="/assets/images/joyfund-hero-image.png"
              alt=""
              fill
              priority
              sizes="(max-width:800px) 123vh, 1080px"
            />
          </div>
        </div>
      </section>
      <div className="frame metrics" aria-busy={stats.isPending}>
        {(
          [
            ["lives_supported", "hero.stats.livesSupported", Heart],
            ["active_campaigns", "hero.stats.activeCampaigns", Building2],
            ["total_raised", "hero.stats.totalRaised", HandHeart],
          ] as const
        ).map(([key, label, Icon]) => (
          <div key={key}>
            <Impact
              value={stats.data?.[key]}
              pending={stats.isPending}
              failed={stats.isError}
              unavailable={unavailable}
            />
            <span>
              {t(label)}
              <Icon aria-hidden size={21} />
            </span>
          </div>
        ))}
      </div>
      <section className="frame block-space" id="make-an-impact">
        <h2>{t("how.title")}</h2>
        <div className="process">
          <div className="photo">
            <Image
              src="/assets/images/how-joyfund-works-pic.jpeg"
              alt={t("how.title")}
              fill
              sizes="(max-width:800px) 100vw, 33vw"
            />
          </div>
          <ol>
            {stepKeys.map((key) => (
              <li key={key} tabIndex={0}>
                <h3>{t(`how.${key}.title`)}</h3>
                <p>{t(`how.${key}.desc1`)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="wash block-space">
        <div className="frame">
          <h2>{t("features.title")}</h2>
          <div className="reasons">
            {whyJoyFundFeatureKeys.map((key, i) => {
              const Icon = icons[i];
              return (
                <article key={key}>
                  <Icon aria-hidden />
                  <h3>{t(`why.${key}.title`)}</h3>
                  <p>{t(`why.${key}.desc`)}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>
      <section className="frame block-space">
        <div className="heading">
          <div>
            <h2>{t("campaigns.activeTitle")}</h2>
            <p>{t("campaigns.activeSubtitle")}</p>
          </div>
          <Link href="/explore">
            {t("campaigns.seeAll")}
            <ChevronRight />
          </Link>
        </div>
        <div className="funds">
          {isPending
            ? t("explore.loading")
            : isError
              ? unavailable
              : campaigns?.length
                ? campaigns.map((c) => <CampaignCard key={c.id} campaign={c} />)
                : t("explore.noResults")}
        </div>
      </section>
      {/* ── Impact Model / About ── */}
      <section className="wash block-space">
        <div className="frame grid md:grid-cols-2 gap-12 items-center">
          <Reveal>
            <div>
              <p
                className="text-xs font-bold uppercase tracking-widest mb-2"
                style={{ color: "var(--primary)" }}
              >
                {t("model.label")}
              </p>
              <h2 className="text-3xl font-black text-[#1A1A2E] mb-4">
                {t("model.title")}
              </h2>
              <p className="text-gray-500 text-sm leading-relaxed mb-4">
                {t("model.desc1")}
              </p>
              <p className="text-gray-500 text-sm leading-relaxed mb-6">
                {t("model.desc2")}
              </p>
              <div className="flex flex-wrap gap-3">
                <span className="px-4 py-2 rounded-full bg-[#F9FAFB] border border-gray-100 text-xs font-semibold text-[#1A1A2E]">
                  {t("model.badge.momo")}
                </span>
                <span className="px-4 py-2 rounded-full bg-[#F9FAFB] border border-gray-100 text-xs font-semibold text-[#1A1A2E]">
                  {t("model.badge.vouchers")}
                </span>
                <span className="px-4 py-2 rounded-full bg-[#F9FAFB] border border-gray-100 text-xs font-semibold text-[#1A1A2E]">
                  {t("model.badge.transparency")}
                </span>
              </div>
            </div>
          </Reveal>
          <Reveal delay={130}>
            <div className="grid grid-cols-2 gap-4">
              <div className="card p-6 text-center">
                <ClipboardCheck
                  size={28}
                  className="mx-auto mb-3"
                  style={{ color: "var(--primary)" }}
                />
                <p className="text-sm font-bold text-[#1A1A2E]">
                  {t("model.card.verified")}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {t("model.card.verifiedDesc")}
                </p>
              </div>
              <div className="card p-6 text-center">
                <Hospital
                  size={28}
                  className="mx-auto mb-3"
                  style={{ color: "var(--primary)" }}
                />
                <p className="text-sm font-bold text-[#1A1A2E]">
                  {t("model.card.hospital")}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {t("model.card.hospitalDesc")}
                </p>
              </div>
              <div className="card p-6 text-center">
                <Globe2
                  size={28}
                  className="mx-auto mb-3"
                  style={{ color: "var(--primary)" }}
                />
                <p className="text-sm font-bold text-[#1A1A2E]">
                  {t("model.card.diaspora")}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {t("model.card.diasporaDesc")}
                </p>
              </div>
              <div className="card p-6 text-center">
                <TrendingUp
                  size={28}
                  className="mx-auto mb-3"
                  style={{ color: "var(--primary)" }}
                />
                <p className="text-sm font-bold text-[#1A1A2E]">
                  {t("model.card.impact")}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {t("model.card.impactDesc")}
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="frame block-space questions">
        <div>
          <h2>{t("support.page.faq.title")}</h2>
          <p>{t("support.page.faq.subtitle")}</p>
        </div>
        <div>
          {supportFaqKeys.map(([q, a]) => (
            <details key={q} name="support">
              <summary>{t(q)}</summary>
              <p>{t(a)}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="frame finale">
        <div>
          <h2>{t("cta.title")}</h2>
          <p>{t("cta.subtitle")}</p>
        </div>
        <Link href="/dashboard/donor/campaigns/create">{t("cta.button")}</Link>
      </section>
    </div>
  );
}
