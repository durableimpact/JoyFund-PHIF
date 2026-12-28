
"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  CheckCircle,
  Copy,
  ExternalLink,
  Heart,
  Loader2,
  ShieldCheck,
  Share2,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import Navbar from "@/components/shared/Navbar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

import { getCommunityDonationSummary } from "@/actions/campaigns";
import { formatXAF } from "@/lib/utils";
import { useCurrentLocale, useI18n } from "@/locales/client";
import { giveAsCommunities } from "@/lib/give-as-communities";
import { giveAsStories } from "@/lib/give-as-stories";
import { giveAsVideos } from "@/lib/give-as-videos";

const shareOptions = [
  {
    id: "facebook",
    labelKey: "dashboard.donor.shareFacebook",
    baseUrl: "https://www.facebook.com/sharer/sharer.php?u=",
    color: "bg-blue-600",
  },
  {
    id: "twitter",
    labelKey: "dashboard.donor.shareTwitter",
    baseUrl: "https://twitter.com/intent/tweet?url=",
    color: "bg-black",
  },
  {
    id: "whatsapp",
    labelKey: "dashboard.donor.shareWhatsApp",
    baseUrl: "https://wa.me/?text=",
    color: "bg-green-500",
  },
  {
    id: "linkedin",
    labelKey: "dashboard.donor.shareLinkedIn",
    baseUrl: "https://www.linkedin.com/sharing/share-offsite/?url=",
    color: "bg-blue-700",
  },
] as const;

export default function CommunityDetailPage({
  communitySlug,
}: {
  communitySlug: string;
}) {
  const t = useI18n();
  const locale = useCurrentLocale();

  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);

  const translateKey = (key: string) =>
    t(key as Parameters<typeof t>[0]);

  const community = giveAsCommunities.find(
    (item) => item.slug === communitySlug,
  );

  // Each community gets only its explicitly configured video.
  // No shared video collection or fallback is used.
  const communityVideo = community
    ? giveAsVideos[community.slug]
    : undefined;

  const communityStory = community
    ? giveAsStories[community.slug]
    : undefined;

  const { data, isLoading, isError } = useQuery({
    queryKey: ["community-donations", communitySlug],
    queryFn: () => getCommunityDonationSummary(communitySlug),
    enabled: !!community,
  });

  const countryNames = new Intl.DisplayNames([locale], {
    type: "region",
  });

  if (!community) return null;

  const heading =
    communityStory?.heading ?? translateKey(community.headingKey);

  const paragraphs =
    communityStory?.paragraphs ?? [
      translateKey(community.introKey),
    ];

  const communityName = translateKey(community.nameKey);

  const copyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("general.somethingWrong"));
    }
  };

  return (
    <div
      className="jf-community-detail min-h-screen"
      style={{ background: "var(--background)" }}
    >
      <Navbar />

      <main className="px-4 pb-16 pt-28">
        <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(280px,1fr)] lg:gap-8">

          {/* Community heading */}
          <h1
            lang={communityStory?.heading ? "en" : locale}
            className="text-3xl font-black leading-tight text-[#1A1A2E] sm:text-4xl lg:col-start-1 lg:row-start-1"
          >
            {heading}
          </h1>

          {/* Community cover image */}
          <div className="relative aspect-video overflow-hidden rounded-3xl border border-gray-200 bg-white lg:col-start-1 lg:row-start-2">
            <picture>
              <source
                type="image/webp"
                srcSet={`${community.cover.small.src} ${community.cover.small.width}w, ${community.cover.large.src} ${community.cover.large.width}w`}
                sizes="(min-width: 1152px) 840px, (min-width: 1024px) calc(100vw - 344px), calc(100vw - 32px)"
              />
              <Image
                src={community.cover.large}
                alt={communityName}
                fill
                unoptimized
                loading="eager"
                fetchPriority="high"
                className="object-cover"
              />
            </picture>
          </div>

          {/* Main actions */}
          <aside className="jf-donation-sidebar card flex flex-col justify-center gap-3 p-6 lg:col-start-2 lg:row-start-2">
            <Link
              href={`/give-as/${community.slug}/donate`}
              className="btn-primary inline-flex min-h-12 items-center justify-center gap-2 px-6"
            >
              {t("campaignDetail.donateNow")}
              <ArrowRight aria-hidden="true" size={17} />
            </Link>

            <Popover
              onOpenChange={(open) => {
                if (open) {
                  setShareUrl(window.location.href);
                }
              }}
            >
              <PopoverTrigger className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-gray-300 px-6 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50">
                {copied ? (
                  <>
                    <CheckCircle
                      aria-hidden="true"
                      className="size-4 text-green-500"
                    />
                    {t("campaignDetail.linkCopied")}
                  </>
                ) : (
                  <>
                    <Share2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("campaignDetail.share")}
                  </>
                )}
              </PopoverTrigger>

              <PopoverContent
                align="center"
                className="w-64 p-3"
              >
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  {t("campaignDetail.shareVia")}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {shareUrl &&
                    shareOptions.map((option) => (
                      <a
                        key={option.id}
                        href={`${option.baseUrl}${encodeURIComponent(shareUrl)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex items-center justify-center rounded-lg px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 ${option.color}`}
                      >
                        {translateKey(option.labelKey)}
                        <ExternalLink
                          aria-hidden="true"
                          className="ml-1 size-3"
                        />
                      </a>
                    ))}
                </div>

                <button
                  type="button"
                  onClick={copyShareUrl}
                  disabled={!shareUrl}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-200 disabled:opacity-50"
                >
                  <Copy aria-hidden="true" size={12} />
                  {t("dashboard.donor.copyLink")}
                </button>
              </PopoverContent>
            </Popover>
          </aside>

          {/* Community content tabs */}
          <Tabs
            defaultValue="Our Cause"
            className="w-full lg:col-start-1 lg:row-start-3"
          >
            <TabsList
              variant="line"
              className="h-auto w-full justify-start gap-4 rounded-none border-b border-gray-200 bg-transparent p-0 sm:gap-6"
            >
              <TabsTrigger
                value="Our Cause"
                className="rounded-none border-b-2 border-transparent px-1 py-3 text-xs font-semibold text-gray-500 data-active:border-primary data-active:bg-transparent data-active:text-[#1A1A2E] sm:text-sm"
              >
                {t("campaignDetail.ourCause")}
              </TabsTrigger>

              {/* Only show the video tab when this community has a video. */}
              {communityVideo && (
                <TabsTrigger
                  value="video"
                  className="rounded-none border-b-2 border-transparent px-1 py-3 text-xs font-semibold text-gray-500 data-active:border-primary data-active:bg-transparent data-active:text-[#1A1A2E] sm:text-sm"
                >
                  {t("campaignDetail.watchAVideo")}
                </TabsTrigger>
              )}

              <TabsTrigger
                value="transparency"
                className="rounded-none border-b-2 border-transparent px-1 py-3 text-xs font-semibold text-gray-500 data-active:border-primary data-active:bg-transparent data-active:text-[#1A1A2E] sm:text-sm"
              >
                {t("campaignDetail.transparency")}
              </TabsTrigger>
            </TabsList>

            {/* Our Cause */}
            <TabsContent
              value="Our Cause"
              lang={communityStory ? "en" : locale}
              className="space-y-5 pt-6"
            >
              {paragraphs.map((paragraph, index) => {
                const isBold =
                  paragraph.startsWith("**") &&
                  paragraph.endsWith("**");

                const isEmphasized =
                  !isBold &&
                  paragraph.startsWith("*") &&
                  paragraph.endsWith("*");

                const text = paragraph.replace(/^\*+|\*+$/g, "");

                return (
                  <p
                    key={`${community.slug}-story-${index}`}
                    className={`text-[15px] leading-relaxed text-gray-600 ${
                      isBold
                        ? "font-bold text-[#1A1A2E]"
                        : isEmphasized
                          ? "font-semibold italic text-[#1A1A2E]"
                          : ""
                    }`}
                  >
                    {text}
                  </p>
                );
              })}
            </TabsContent>

            {/* Community-specific video: exactly one iframe maximum. */}
            {communityVideo && (
              <TabsContent
                value="video"
                className="pt-6"
              >
                <div className="max-w-3xl rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                  <div className="relative aspect-video overflow-hidden rounded-xl bg-black">
                    <iframe
                      key={`${community.slug}-${communityVideo.id}`}
                      src={`https://www.youtube.com/embed/${communityVideo.id}?rel=0`}
                      title={`${communityName} - JoyFund`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      className="absolute inset-0 size-full"
                    />
                  </div>
                </div>
              </TabsContent>
            )}

            {/* Financial transparency */}
            <TabsContent
              value="transparency"
              className="pt-6"
            >
              <div className="card p-6">
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <ShieldCheck
                      aria-hidden="true"
                      className="size-5"
                    />
                  </span>

                  <div>
                    <h2 className="text-lg font-bold text-[#1A1A2E]">
                      {t("campaignDetail.financialTransparency")}
                    </h2>

                    {isLoading ? (
                      <Loader2
                        aria-label={t("general.loading")}
                        className="mt-4 size-5 animate-spin text-primary"
                      />
                    ) : isError ? (
                      <p
                        role="alert"
                        className="mt-4 text-sm text-red-600"
                      >
                        {t("giveAs.detail.loadError")}
                      </p>
                    ) : (
                      <>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                          <div>
                            <p className="text-sm text-gray-500">
                              {t("giveAs.detail.raised")}
                            </p>

                            <p className="mt-1 text-2xl font-black text-[#1A1A2E]">
                              {formatXAF(
                                Number(data?.total_raised || 0),
                              )}
                            </p>
                          </div>

                          <div>
                            <p className="text-sm text-gray-500">
                              {t("giveAs.detail.contributions")}
                            </p>

                            <p className="mt-1 text-2xl font-black text-[#1A1A2E]">
                              {data?.donation_count || 0}
                            </p>
                          </div>
                        </div>

                        <Link
                          href="/trust-and-transparency"
                          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
                        >
                          {t("footer.trust")}
                          <ArrowRight
                            aria-hidden="true"
                            size={16}
                          />
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {/* Recent contributions */}
          <section className="card p-6 lg:col-start-2 lg:row-start-3">
            <h2 className="text-lg font-bold text-[#1A1A2E]">
              {t("giveAs.detail.recent")}
            </h2>

            {isLoading ? (
              <div className="flex items-center gap-2 py-8 text-sm text-gray-500">
                <Loader2
                  aria-label={t("general.loading")}
                  className="size-4 animate-spin"
                />
                {t("general.loading")}
              </div>
            ) : isError ? (
              <p
                role="alert"
                className="py-6 text-sm text-red-600"
              >
                {t("giveAs.detail.loadError")}
              </p>
            ) : data?.recent_donations.length ? (
              <ul className="mt-3 divide-y divide-gray-100">
                {data.recent_donations.map((donation) => {
                  const donorDetail =
                    community.slug === "diaspora"
                      ? donation.country_of_residence
                      : donation.group_name;

                  return (
                    <li
                      key={donation.id}
                      className="flex items-start justify-between gap-4 py-3 first:pt-1"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-500">
                          <Heart
                            aria-hidden="true"
                            className="size-4"
                          />
                        </span>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-800">
                            {donation.donor_name}
                          </p>

                          {donorDetail && (
                            <p className="truncate text-xs text-gray-500">
                              {community.slug === "diaspora"
                                ? countryNames.of(donorDetail)
                                : donorDetail}
                            </p>
                          )}
                        </div>
                      </div>

                      <span className="shrink-0 text-sm font-bold text-primary">
                        {formatXAF(Number(donation.net_amount))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="py-6 text-sm text-gray-500">
                {t("giveAs.detail.noDonations")}
              </p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
