"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useI18n } from "@/locales/client";
import type { giveAsCommunities } from "@/lib/give-as-communities";

type GiveAsCommunity = (typeof giveAsCommunities)[number];

export default function CommunityCard({ community }: { community: GiveAsCommunity }) {
  const t = useI18n();

  return (
    <Link href={`/give-as/${community.slug}`} className="jf-community-card group">
      <div className="jf-community-cover">
        <Image src={community.cover.small} alt="" fill sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw" />
      </div>
      <div className="jf-community-content">
        <div className="jf-community-icon"><Image src={community.icon} unoptimized alt="" className="h-full w-full object-contain" /></div>
        <h2>{t(community.nameKey)}</h2>
        <p>{t(community.descriptionKey)}</p>
        <span className="jf-text-link">{t("giveAs.giveNow")} <ArrowRight size={17} aria-hidden /></span>
      </div>
    </Link>
  );
}
