import { notFound } from "next/navigation";
import CommunityDonationForm from "@/components/give-as/CommunityDonationForm";
import { giveAsCommunities } from "@/lib/give-as-communities";

export default async function GiveAsDonatePage({
  params,
}: {
  params: Promise<{ community: string }>;
}) {
  const { community: slug } = await params;
  if (!giveAsCommunities.some((item) => item.slug === slug)) notFound();

  return <CommunityDonationForm communitySlug={slug} />;
}
