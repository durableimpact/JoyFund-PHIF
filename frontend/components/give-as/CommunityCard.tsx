"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/locales/client";
import type { giveAsCommunities } from "@/lib/give-as-communities";

type GiveAsCommunity = (typeof giveAsCommunities)[number];

export default function CommunityCard({
  community,
}: {
  community: GiveAsCommunity;
}) {
  const t = useI18n();
  const Icon = community.icon;

  return (
    <Link
      href={`/give-as/${community.slug}`}
      className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <Card className="h-full gap-3 p-4 transition-shadow duration-200 group-hover:shadow-md sm:p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary sm:size-12">
            <Icon aria-hidden="true" className="size-6" strokeWidth={1.8} />
          </span>
          <CardTitle className="text-sm font-bold leading-tight sm:text-base">
            {t(community.nameKey)}
          </CardTitle>
        </div>
        <CardDescription className="flex-1 text-xs leading-relaxed sm:text-sm">
          {t(community.descriptionKey)}
        </CardDescription>
        <span className="btn-primary mt-2 w-fit px-4 py-2 text-xs sm:text-sm">
          {t("giveAs.giveNow")}
          <ArrowRight aria-hidden="true" className="size-4" />
        </span>
      </Card>
    </Link>
  );
}
