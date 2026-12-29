"use client";
import { Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Heart } from "lucide-react";
import Navbar from "@/components/shared/Navbar";
import { Helmet } from "react-helmet-async";
import { formatXAF } from "@/lib/utils";
import { getCampaign } from "@/actions/campaigns";
import { DetailPageSkeleton } from "@/components/shared/PageSkeletons";
import { useI18n } from "@/locales/client";
import Checkout from "@/components/checkout/Checkout";

function DonatePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const t = useI18n();
  // Fetch campaign with React Query
  const { data: campaign, isLoading } = useQuery({
    queryKey: ["campaign", id],
    queryFn: async () => await getCampaign(id as string),
    enabled: !!id,
  });

  const campaignTitle = campaign?.title || t("general.campaign");
  const campaignDesc =
    campaign?.description?.slice(0, 160) || t("donate.metaFallback");

  if (isLoading) {
    return (
      <div className="jf-public page-checkout min-h-screen" style={{ background: "var(--background)" }}>
        <Navbar publicUI />
        <div className="pt-32">
          <DetailPageSkeleton />
        </div>
      </div>
    );
  }

  if (!campaign && !isLoading)
    return (
      <div
        className="jf-public page-checkout min-h-screen flex items-center justify-center"
        style={{ background: "var(--background)" }}
      >
        <div className="text-center card p-10 max-w-sm">
          <p className="text-gray-500 mb-4">{t("donate.campaignNotFound")}</p>
          <button
            onClick={() => router.push("/explore")}
            className="btn-primary"
          >
            {t("donate.exploreCampaigns")}
          </button>
        </div>
      </div>
    );

  const color = "var(--sea)";

  return (
    <div className="jf-public page-checkout min-h-screen" style={{ background: "var(--background)" }}>
      <Helmet>
        <title>{`${t("donate.pageTitle", { title: campaignTitle })} | JoyFund`}</title>
        <meta name="description" content={campaignDesc} />
        <link
          rel="canonical"
          href={`https://joy-fund.com/campaign/${id}/donate`}
        />
        <meta property="og:site_name" content="JoyFund" />
        <meta property="og:title" content={t("donate.pageTitle", { title: campaignTitle })} />
        <meta property="og:description" content={campaignDesc} />
        <meta
          property="og:url"
          content={`https://joy-fund.com/campaign/${id}/donate`}
        />
        <meta property="og:type" content="website" />
        {campaign?.cover_image && (
          <meta property="og:image" content={campaign.cover_image} />
        )}
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "DonateAction",
            name: t("donate.pageTitle", { title: campaignTitle }),
            description: campaignDesc,
            url: `https://joy-fund.com/campaign/${id}/donate`,
            action: {
              "@type": "DonateAction",
              target: {
                "@type": "EntryPoint",
                urlTemplate: `https://joy-fund.com/campaign/${id}/donate`,
              },
            },
          })}
        </script>
      </Helmet>
      <Navbar publicUI />
      <div className="pt-24 pb-16 px-4">
        <div className="max-w-2xl mx-auto">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1 text-gray-500 text-sm mb-6 hover:text-gray-700"
          >
            <ArrowLeft size={16} /> {t("donate.back")}
          </button>

          {/* Campaign summary */}
          {campaign && (
            <div
              className="giving-summary card p-4 flex items-center gap-3 mb-5"
              style={{ borderLeft: `4px solid ${color}` }}
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shrink-0"
                style={{ background: color }}
              >
                <Heart size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm text-[#15372f]">
                  {campaign.title}
                </p>
                <p className="text-xs text-gray-500">
                  {formatXAF(campaign.total_net_raised || 0)} {t("campaignDetail.raisedOf")}{" "}
                  {formatXAF(campaign.goal_amount || 0)}
                </p>
              </div>
            </div>
          )}

          <Checkout key={id} campaign={id} />
        </div>
      </div>
    </div>
  );
}

export default function DonatePageWrapper() {
  return (
    <Suspense
      fallback={
        <div className="jf-public page-checkout min-h-screen flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#086659] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <DonatePage />
    </Suspense>
  );
}
