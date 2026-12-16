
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
      className="
        group block aspect-square min-w-0
        rounded-2xl
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-[var(--give-as-accent)]
        focus-visible:ring-offset-2
      "
    >
      <Card
        className="
          flex h-full min-h-0 flex-col
          justify-center
          gap-2 overflow-hidden p-3
          transition-all duration-200
          group-hover:-translate-y-1
          group-hover:shadow-lg
          group-hover:ring-[var(--give-as-accent)]/30
          sm:gap-2.5 sm:p-4
          motion-reduce:transition-none
        "
      >
        {/* Community icon and information */}
        <div className="flex min-h-0 items-center gap-2.5 sm:gap-3">

          {/* Large standalone icon — no background */}
          <div
            className="
              flex w-[40%] shrink-0
              items-center justify-center
              text-[var(--give-as-accent)]
            "
          >
            <Icon
              aria-hidden="true"
              className="
                size-10
                sm:size-12
                lg:size-14
                transition-transform duration-200
                group-hover:scale-110
              "
              strokeWidth={1.7}
            />
          </div>

          {/* Community name and description */}
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <CardTitle
              className="
                break-words text-xs font-bold
                leading-snug
                sm:text-sm
                [overflow-wrap:anywhere]
              "
            >
              {t(community.nameKey)}
            </CardTitle>

            <CardDescription
              className="
                line-clamp-4 min-w-0
                break-words text-[10px]
                leading-relaxed
                sm:text-xs
                [overflow-wrap:anywhere]
              "
            >
              {t(community.descriptionKey)}
            </CardDescription>
          </div>
        </div>

        {/* Compact centered action */}
        <div className="flex w-full justify-center">
          <span
            className="
              inline-flex min-h-9 max-w-full
              items-center justify-center gap-2
              rounded-full
              border border-[var(--give-as-accent)]
              px-3 py-1.5
              text-[11px] font-semibold
              text-[var(--give-as-accent)]
              transition-all duration-200
              group-hover:bg-[var(--give-as-accent)]
              group-hover:text-white
              sm:px-4 sm:text-xs
            "
          >
            <span className="min-w-0 break-words text-center">
              {t("giveAs.giveNow")}
            </span>

            <ArrowRight
              aria-hidden="true"
              className="
                size-4 shrink-0
                transition-transform duration-200
                group-hover:translate-x-1
              "
            />
          </span>
        </div>
      </Card>
    </Link>
  );
}
