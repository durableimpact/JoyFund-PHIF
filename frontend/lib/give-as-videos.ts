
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
    id: "PSxZndYqBd0",
  },
  family: {
    id: "IpEsZmv3hek",
  },
  muslim: {
    id: "6GDxAonmHpI",
  },
  christian: {
    id: "y4fxHkWo6Y8",
  },
} satisfies Partial<Record<CommunitySlug, CommunityVideo>>;
