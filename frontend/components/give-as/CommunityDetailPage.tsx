"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Heart, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import Navbar from "@/components/shared/Navbar";
import { getCommunityDonationSummary } from "@/actions/campaigns";
import { formatXAF } from "@/lib/utils";
import { useCurrentLocale, useI18n } from "@/locales/client";
import { giveAsCommunities } from "@/lib/give-as-communities";

export default function CommunityDetailPage({
  communitySlug,
}: {
  communitySlug: string;
}) {
  const t = useI18n();
  const locale = useCurrentLocale();
  const translateKey = (key: string) => t(key as Parameters<typeof t>[0]);
  const community = giveAsCommunities.find((item) => item.slug === communitySlug);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["community-donations", communitySlug],
    queryFn: () => getCommunityDonationSummary(communitySlug),
    enabled: !!community,
  });
  const countryNames = new Intl.DisplayNames([locale], { type: "region" });

  if (!community) return null;
  const Icon = community.icon;

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <Navbar />
      <main className="px-4 pb-16 pt-28">
        <div className="mx-auto max-w-5xl">
          <Link
            href="/give-as"
            className="mb-6 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            {t("giveAs.back")}
          </Link>

          <section className="card overflow-hidden p-6 sm:p-10">
            <div className="mb-6 flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Icon aria-hidden="true" className="size-7" strokeWidth={1.8} />
            </div>
            <h1 className="max-w-3xl text-3xl font-black leading-tight text-[#1A1A2E] sm:text-4xl">
              {translateKey(community.headingKey)}
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-gray-600">
              {translateKey(community.introKey)}
            </p>
            <p className="mt-5 max-w-3xl rounded-xl border border-primary/15 bg-primary/5 p-4 text-sm leading-relaxed text-gray-700">
              {t("giveAs.detail.poolNotice")}
            </p>
            <Link
              href={`/give-as/${community.slug}/donate`}
              className="btn-primary mt-7 inline-flex items-center gap-2 px-6 py-3"
            >
              {t("giveAs.detail.cta")}
              <ArrowRight aria-hidden="true" size={17} />
            </Link>
          </section>

          <section className="mt-6 grid gap-6 md:grid-cols-[0.8fr_1.2fr]">
            <div className="card p-6">
              <p className="text-sm font-semibold text-gray-500">
                {t("giveAs.detail.raised")}
              </p>
              {isLoading ? (
                <Loader2
                  aria-label={t("general.loading")}
                  className="mt-4 size-5 animate-spin text-primary"
                />
              ) : (
                <>
                  <p className="mt-2 text-3xl font-black text-[#1A1A2E]">
                    {formatXAF(Number(data?.total_raised || 0))}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    {data?.donation_count || 0}{" "}
                    {t("giveAs.detail.contributions")}
                  </p>
                </>
              )}
            </div>

            <div className="card p-6">
              <h2 className="text-lg font-bold text-[#1A1A2E]">
                {t("giveAs.detail.recent")}
              </h2>
              {isLoading ? (
                <div className="flex items-center gap-2 py-8 text-sm text-gray-500">
                  <Loader2 className="size-4 animate-spin" />
                  {t("general.loading")}
                </div>
              ) : isError ? (
                <p className="py-6 text-sm text-red-600">
                  {t("giveAs.detail.loadError")}
                </p>
              ) : data?.recent_donations.length ? (
                <ul className="mt-3 divide-y divide-gray-100">
                  {data.recent_donations.map((donation) => (
                    <li
                      key={donation.id}
                      className="flex items-start justify-between gap-4 py-3 first:pt-1"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-500">
                          <Heart aria-hidden="true" className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-800">
                            {donation.donor_name}
                          </p>
                          {community.slug === "diaspora" &&
                            donation.country_of_residence && (
                              <p className="text-xs text-gray-500">
                                {countryNames.of(donation.country_of_residence)}
                              </p>
                            )}
                        </div>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-primary">
                        {formatXAF(Number(donation.net_amount))}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-sm text-gray-500">
                  {t("giveAs.detail.noDonations")}
                </p>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
