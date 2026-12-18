import diasporaIcon from "@/assets/give-as/diaspora-icon.webp";
import diasporaCoverSmall from "@/assets/give-as/diaspora-cover-640.webp";
import diasporaCoverLarge from "@/assets/give-as/diaspora-cover-1200.webp";
import corporateIcon from "@/assets/give-as/corporate-icon.webp";
import corporateCoverSmall from "@/assets/give-as/corporate-cover-640.webp";
import corporateCoverLarge from "@/assets/give-as/corporate-cover-1200.webp";
import alumniIcon from "@/assets/give-as/alumni-icon.webp";
import alumniCoverSmall from "@/assets/give-as/alumni-cover-640.webp";
import alumniCoverLarge from "@/assets/give-as/alumni-cover-1200.webp";
import muslimIcon from "@/assets/give-as/muslim-icon.webp";
import muslimCoverSmall from "@/assets/give-as/muslim-cover-640.webp";
import muslimCoverLarge from "@/assets/give-as/muslim-cover-1200.webp";
import christianIcon from "@/assets/give-as/christian-icon.webp";
import christianCoverSmall from "@/assets/give-as/christian-cover-640.webp";
import christianCoverLarge from "@/assets/give-as/christian-cover-1200.webp";
import familyIcon from "@/assets/give-as/family-icon.webp";
import familyCoverSmall from "@/assets/give-as/family-cover-640.webp";
import familyCoverLarge from "@/assets/give-as/family-cover-1200.webp";

export const giveAsCommunities = [
  {
    slug: "diaspora",
    nameKey: "giveAs.community.diaspora.name",
    descriptionKey: "giveAs.community.diaspora.description",
    headingKey: "giveAs.community.diaspora.heading",
    introKey: "giveAs.community.diaspora.intro",
    requiresGroupName: false,
    icon: diasporaIcon,
    cover: { small: diasporaCoverSmall, large: diasporaCoverLarge },
  },
  {
    slug: "corporate",
    nameKey: "giveAs.community.corporate.name",
    descriptionKey: "giveAs.community.corporate.description",
    headingKey: "giveAs.community.corporate.heading",
    introKey: "giveAs.community.corporate.intro",
    requiresGroupName: true,
    icon: corporateIcon,
    cover: { small: corporateCoverSmall, large: corporateCoverLarge },
  },
  {
    slug: "alumni",
    nameKey: "giveAs.community.alumni.name",
    descriptionKey: "giveAs.community.alumni.description",
    headingKey: "giveAs.community.alumni.heading",
    introKey: "giveAs.community.alumni.intro",
    requiresGroupName: true,
    icon: alumniIcon,
    cover: { small: alumniCoverSmall, large: alumniCoverLarge },
  },
  {
    slug: "muslim",
    nameKey: "giveAs.community.muslim.name",
    descriptionKey: "giveAs.community.muslim.description",
    headingKey: "giveAs.community.muslim.heading",
    introKey: "giveAs.community.muslim.intro",
    requiresGroupName: true,
    icon: muslimIcon,
    cover: { small: muslimCoverSmall, large: muslimCoverLarge },
  },
  {
    slug: "christian",
    nameKey: "giveAs.community.christian.name",
    descriptionKey: "giveAs.community.christian.description",
    headingKey: "giveAs.community.christian.heading",
    introKey: "giveAs.community.christian.intro",
    requiresGroupName: true,
    icon: christianIcon,
    cover: { small: christianCoverSmall, large: christianCoverLarge },
  },
  {
    slug: "family",
    nameKey: "giveAs.community.family.name",
    descriptionKey: "giveAs.community.family.description",
    headingKey: "giveAs.community.family.heading",
    introKey: "giveAs.community.family.intro",
    requiresGroupName: true,
    icon: familyIcon,
    cover: { small: familyCoverSmall, large: familyCoverLarge },
  },
] as const;
