"use client";

import CommunityCard from "@/components/give-as/CommunityCard";
import { giveAsCommunities } from "@/lib/give-as-communities";

export default function CommunityGrid() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-6 lg:gap-6">
      {giveAsCommunities.map((community) => (
        <CommunityCard key={community.slug} community={community} />
      ))}
    </div>
  );
}
