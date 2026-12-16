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
    // The link is the size container: every cqw value below is a % of the card width,
    // so the layout keeps the mockup's proportions at any size.
    <Link
      href={`/give-as/${community.slug}`}
      className="
        group block h-full min-w-0 rounded-2xl
        [container-type:inline-size]
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-[var(--give-as-accent)]
        focus-visible:ring-offset-2
      "
    >
      <Card
        className="
          flex h-full min-h-[87cqw] flex-col !gap-0 rounded-2xl
          !px-[7cqw] !pb-[6.5cqw] !pt-[5cqw]
          shadow-[0_4px_20px_rgba(0,0,0,0.10)] ring-0
          transition-all duration-200
          group-hover:-translate-y-1
          group-hover:shadow-[0_10px_28px_rgba(0,0,0,0.14)]
          motion-reduce:transform-none motion-reduce:transition-none
        "
      >
        {/* Icon + title */}
        <div className="flex items-center gap-[4cqw]">
          <div className="size-[31cqw] shrink-0 overflow-hidden rounded-full bg-[#e6fbe8]">
            <Image
              src={community.iconSrc}
              alt=""
              width={320}
              height={320}
              aria-hidden="true"
              className="
                h-full w-full object-contain
                transition-transform duration-200
                group-hover:scale-105
                motion-reduce:transform-none
              "
            />
          </div>

          <CardTitle
            className="
              min-w-0 flex-1 break-words
              text-[length:8.3cqw] font-bold leading-[1.18]
              text-[#052e16] dark:text-foreground
            "
          >
            {t(community.nameKey)}
          </CardTitle>
        </div>

        {/* Description, full width under the header */}
        <CardDescription
          className="
            mt-[2.5cqw] break-words px-[1cqw]
            text-[length:5.7cqw] leading-[1.38]
            text-foreground/80
          "
        >
          {t(community.descriptionKey)}
        </CardDescription>

        {/* Action, pinned to the bottom so buttons align across a row */}
        <div className="mt-auto flex justify-center pt-[4cqw]">
          <span
            className="
              inline-flex min-h-[15cqw] w-[72cqw] max-w-full
              items-center justify-center gap-[3cqw]
              rounded-full border-[0.6cqw] border-[var(--give-as-accent)]
              px-[4cqw] py-[2cqw]
              text-[length:6.2cqw] font-semibold
              text-[var(--give-as-accent)]
              transition-colors duration-200
              group-hover:bg-[var(--give-as-accent)]
              group-hover:text-white
            "
          >
            <span className="min-w-0 break-words text-center">
              {t("giveAs.giveNow")}
            </span>

            <Image
              src="/icons/give-as/arrow-right.svg"
              alt=""
              aria-hidden="true"
              width={24}
              height={24}
              className="
                size-[6.5cqw] shrink-0
                transition-transform duration-200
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