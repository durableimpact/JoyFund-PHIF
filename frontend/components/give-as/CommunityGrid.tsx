"use client";

import CommunityCard from "@/components/give-as/CommunityCard";
import { giveAsCommunities } from "@/lib/give-as-communities";

export default function CommunityGrid() {
  return (
    <ul className="jf-community-grid">
      {giveAsCommunities.map((community) => (
        <li key={community.slug}><CommunityCard community={community} /></li>
      ))}
    </ul>
  );
}
