import { notFound, redirect } from "next/navigation";
import CommunityDetailPage from "@/components/give-as/CommunityDetailPage";
import { giveAsCommunities } from "@/lib/give-as-communities";

export default async function GiveAsCommunityPage({
  params,
}: {
  params: Promise<{ locale: string; community: string }>;
}) {
  const { locale, community: slug } = await params;

  // Preserve previously shared links.
  if (slug === "other") {
    redirect(`/${locale}/give-as/family`);
  }

  if (!giveAsCommunities.some((item) => item.slug === slug)) {
    notFound();
  }

  return <CommunityDetailPage communitySlug={slug} />;
}