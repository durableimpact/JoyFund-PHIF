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
      <Card className="h-full min-h-64 gap-4 p-4 transition-[transform,box-shadow] duration-200 group-hover:-translate-y-1 group-hover:shadow-lg group-hover:ring-primary/30 motion-reduce:transition-none sm:p-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary ring-1 ring-primary/15 transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
            <Icon
              aria-hidden="true"
              className="size-6 transition-transform duration-200 group-hover:scale-110"
              strokeWidth={1.8}
            />
          </span>
          <CardTitle className="min-w-0 break-words pt-1 text-sm font-bold leading-snug [overflow-wrap:anywhere] sm:text-base">
            {t(community.nameKey)}
          </CardTitle>
        </div>
        <CardDescription className="min-w-0 flex-1 break-words text-xs leading-relaxed [overflow-wrap:anywhere] sm:text-sm">
          {t(community.descriptionKey)}
        </CardDescription>
        <span className="mt-auto inline-flex min-h-10 w-fit min-w-0 max-w-full items-center justify-center gap-2 rounded-full border border-primary px-4 py-2 text-xs font-semibold text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:bg-primary group-focus-visible:text-primary-foreground sm:text-sm">
          <span className="min-w-0 break-words text-center [overflow-wrap:anywhere]">
            {t("giveAs.giveNow")}
          </span>
          <ArrowRight
            aria-hidden="true"
            className="size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </span>
      </Card>
    </Link>
  );
}
