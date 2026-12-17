
import { giveAsCommunities } from "@/lib/give-as-communities";

type CommunitySlug = (typeof giveAsCommunities)[number]["slug"];

type CommunityVideo = {
  id: string;
};

export const giveAsVideos = {
  diaspora: {
    id: "-i90pEKJUaQ",
  },
  alumni: {
    id: "CDqlUvSCqHQ",
  },
  corporate: {
    id: "Rafim8QAWDw",
  },
  family: {
    id: "IpEsZmv3hek",
  },
  muslim: {
    id: "6GDxAonmHpI",
  },
} satisfies Partial<Record<CommunitySlug, CommunityVideo>>;
