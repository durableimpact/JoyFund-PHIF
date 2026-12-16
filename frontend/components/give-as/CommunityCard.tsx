
"use client";

import Image from "next/image";
import Link from "next/link";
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
          justify-center gap-2
          overflow-hidden
          !py-[1.33px] px-3 sm:px-4
          transition-all duration-200
          group-hover:-translate-y-1
          group-hover:shadow-lg
          group-hover:ring-[var(--give-as-accent)]/30
          motion-reduce:transition-none
        "
      >
        {/* Icon and community information */}
        <div className="flex min-h-0 items-center gap-2.5 sm:gap-3">
          <div className="flex aspect-square w-[40%] shrink-0 items-center justify-center">
            <Image
              src={community.iconSrc}
              alt=""
              width={96}
              height={96}
              aria-hidden="true"
              className="
                h-full w-full object-contain
                transition-transform duration-200
                group-hover:scale-110
              "
            />
          </div>

          {/* Community information */}
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <CardTitle
              className="
                break-words text-xs font-bold
                leading-snug sm:text-sm
                [overflow-wrap:anywhere]
              "
            >
              {t(community.nameKey)}
            </CardTitle>

            <CardDescription
              className="
                line-clamp-4 min-w-0
                break-words text-[10px]
                leading-relaxed sm:text-xs
                [overflow-wrap:anywhere]
              "
            >
              {t(community.descriptionKey)}
            </CardDescription>
          </div>
        </div>

        {/* Centered action */}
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

            <Image
              src="/icons/give-as/arrow-right.svg"
              alt=""
              aria-hidden="true"
              width={16}
              height={16}
              className="
                size-4 shrink-0
                transition-all duration-200
                group-hover:translate-x-1
                group-hover:brightness-0
                group-hover:invert
              "
            />
          </span>
        </div>
      </Card>
    </Link>
  );
}
