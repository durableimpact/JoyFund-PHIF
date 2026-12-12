import { notFound } from "next/navigation";
import CommunityDetailPage from "@/components/give-as/CommunityDetailPage";
import { giveAsCommunities } from "@/lib/give-as-communities";

export default async function GiveAsCommunityPage({
  params,
}: {
  params: Promise<{ community: string }>;
}) {
  const { community: slug } = await params;
  if (!giveAsCommunities.some((item) => item.slug === slug)) notFound();

  return <CommunityDetailPage communitySlug={slug} />;
}
