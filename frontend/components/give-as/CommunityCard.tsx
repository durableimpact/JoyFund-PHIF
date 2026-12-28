"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useI18n, useCurrentLocale } from "@/locales/client";
import type { giveAsCommunities } from "@/lib/give-as-communities";

type GiveAsCommunity = (typeof giveAsCommunities)[number];

export default function CommunityCard({ community }: { community: GiveAsCommunity }) {
  const t = useI18n();
  const locale = useCurrentLocale();
  return (
    <Link href={`/${locale}/give-as/${community.slug}`} className="jf-choice-card group">
      <div className="jf-choice-icon">
        <Image src={community.icon} unoptimized alt="" className="h-full w-full object-contain" />
      </div>
      <h2>{t(community.nameKey)}</h2>
      <p>{t(community.descriptionKey)}</p>
      <span className="jf-choice-action">{t("giveAs.giveNow")} <ArrowRight size={18} aria-hidden /></span>
    </Link>
  );
}
