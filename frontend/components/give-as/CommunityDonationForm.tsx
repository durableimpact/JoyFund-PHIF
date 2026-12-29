"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Checkout from "@/components/checkout/Checkout";
import Navbar from "@/components/shared/Navbar";
import { useCurrentLocale, useI18n } from "@/locales/client";
import { giveAsCommunities } from "@/lib/give-as-communities";
import Image from "next/image";

export default function CommunityDonationForm({
  communitySlug,
}: {
  communitySlug: string;
}) {
  const t = useI18n();
  const locale = useCurrentLocale();
  const community = giveAsCommunities.find((item) => item.slug === communitySlug);
  const individual = communitySlug === "individual";
  const channel = individual ? "individual" : community?.slug;
  const communityName = community
    ? t(community.nameKey as Parameters<typeof t>[0])
    : "";
  return (
    <div className="jf-public page-checkout min-h-screen" style={{ background: "var(--background)" }}>
      <Navbar publicUI />
      <div className="px-4 pb-16 pt-28">
        <div className="mx-auto max-w-2xl">
          <Link
            href={individual ? "/" + locale : "/" + locale + "/give-as/" + channel}
            className="mb-6 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            {t("donate.back")}
          </Link>

          {community && (
            <div className="giving-summary card mb-5 flex items-center gap-3 border-l-4 border-primary p-4">
              <span className="flex size-10 shrink-0 items-center justify-center">
                <Image
                  src={community.icon}
                  unoptimized
                  alt=""
                  aria-hidden="true"
                  width={32}
                  height={32}
                  className="size-8 object-contain"
                />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-gray-500">{t("giveAs.donate.community")}</p>
                <p className="text-sm font-bold text-[#15372f]">
                  {communityName}
                </p>
              </div>
            </div>
          )}

          <Checkout key={channel} community={communitySlug} />
        </div>
      </div>
    </div>
  );
}
