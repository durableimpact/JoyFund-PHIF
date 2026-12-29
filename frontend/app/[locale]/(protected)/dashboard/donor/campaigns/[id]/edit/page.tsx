"use client";
import { startTransition, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Loader2, ImagePlus, X } from "lucide-react";
import { getCampaign, updateCampaign } from "@/actions/campaigns";
import { getErrorMessage } from "@/lib/errors";
import { DetailPageSkeleton } from "@/components/shared/PageSkeletons";
import { useI18n } from "@/locales/client";

export default function EditCampaignPage() {
  const t = useI18n();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: session, status } = useSession();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const authUserId = session?.user?.id;
  const token = (session as any)?.accessToken || (session?.user as any)?.accessToken;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [goalAmount, setGoalAmount] = useState(0);
  const [endDate, setEndDate] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [coverImagePreview, setCoverImagePreview] = useState<string | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?redirect=/dashboard/donor/campaigns/${id}/edit`);
    }
  }, [status, router, id]);

  // Fetch campaign
  const { data: campaign, isLoading: campaignLoading } = useQuery({
    queryKey: ["donor-campaign", authUserId, id],
    queryFn: async () => await getCampaign(id as string, token),
    enabled: !!token && !!authUserId && !!id,
  });

  // Load campaign data when fetched
  useEffect(() => {
    if (campaign) {
      startTransition(() => {
        setTitle(campaign.title);
        setDescription(campaign.description);
        setGoalAmount(campaign.goal_amount);
        setEndDate(campaign.end_date?.split("T")[0] || "");
        setIsPublic(campaign.is_public);
        if (campaign.cover_image) {
          setCoverImagePreview(campaign.cover_image);
        }
        setIsLoading(false);
      });
    }
  }, [campaign]);

  // Mutation for updating campaign
  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!token) throw new Error("No access token");

      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("goal_amount", goalAmount.toString());
      formData.append("end_date", new Date(endDate).toISOString());
      formData.append("is_public", isPublic.toString());
      if (coverImage) {
        formData.append("cover_image", coverImage);
      }

      return await updateCampaign(id as string, token, formData);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["donor-campaign", authUserId, id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["donor-campaign-donations", authUserId, id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["my-campaigns", authUserId],
      });
      alert(t('donor.campaigns.edit.updateSuccess'));
      router.push(`/dashboard/donor/campaigns/${id}`);
    },
    onError: (error: any) => {
      alert(getErrorMessage(error, t('donor.campaigns.edit.updateFailed')));
    },
  });

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setCoverImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setCoverImage(null);
    setCoverImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  if (isLoading || !campaign) {
    return <DetailPageSkeleton />;
  }

  if (!campaign) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "var(--background)" }}
      >
        <div className="text-center card p-10 max-w-sm">
          <p className="text-gray-500 mb-4">{t('donor.campaigns.edit.campaignNotFound')}</p>
          <Link href="/dashboard/donor/campaigns" className="btn-primary">
            {t('donor.campaigns.edit.backToCampaigns')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <div className=" pb-16 px-4">
        <div className="container mx-auto">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1 text-gray-500 text-sm mb-6 hover:text-gray-700"
          >
            <ArrowLeft size={16} /> {t('general.back')}
          </button>

          <div className="card p-6">
            <h1 className="text-2xl font-black text-[var(--joy-ink)] mb-6">
              {t('donor.campaigns.edit.editCampaign')}
            </h1>

            <div className="space-y-6">
              {/* Cover Image */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-2 block">
                  {t('donor.campaigns.edit.campaignCoverImage')}
                </label>
                <div className="relative">
                  {coverImagePreview ? (
                    <div className="relative rounded-2xl overflow-hidden border-2 border-gray-200 h-40 bg-gray-100">
                      <Image
                        src={coverImagePreview}
                        alt={t('donor.campaigns.edit.campaignCoverAlt')}
                        fill
                        className="object-cover"
                      />
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full border-2 border-dashed border-gray-300 rounded-2xl p-8 text-center hover:border-[var(--joy-sea)] transition-colors"
                    >
                      <ImagePlus
                        size={32}
                        className="mx-auto text-gray-400 mb-2"
                      />
                      <p className="text-sm font-medium text-gray-700">
                        {t('donor.campaigns.edit.clickToUploadCover')}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {t('donor.campaigns.edit.uploadHint')}
                      </p>
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Campaign Title */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">
                  {t('donor.campaigns.edit.campaignTitle')}
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('donor.campaigns.edit.titlePlaceholder')}
                />
              </div>

              {/* Description */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">
                  {t('donor.campaigns.edit.campaignDescription')}{" "}
                  <span className="font-normal text-gray-400">
                    {t('donor.campaigns.edit.minChars')}
                  </span>
                </label>
                <textarea
                  className="input-field min-h-24 resize-none"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t('donor.campaigns.edit.descriptionPlaceholder')}
                />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>{description.length} {t('donor.campaigns.edit.characters')}</span>
                  <span
                    className={
                      description.length < 50
                        ? "text-amber-500"
                        : "text-emerald-500"
                    }
                  >
                    {description.length < 50
                      ? t('donor.campaigns.edit.moreNeeded', { count: 50 - description.length })
                      : t('donor.campaigns.edit.good')}
                  </span>
                </div>
              </div>

              {/* Goal Amount */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">
                  {t('donor.campaigns.edit.goalAmount')}
                </label>
                <input
                  type="number"
                  className="input-field font-mono text-lg"
                  min={6000}
                  step={6000}
                  value={goalAmount}
                  onChange={(e) => setGoalAmount(Number(e.target.value))}
                  placeholder={t('donor.campaigns.edit.goalPlaceholder')}
                />
                <p className="text-xs text-gray-400 mt-1">
                  {Math.round(goalAmount / 60000) === 1
                    ? t('donor.campaigns.edit.deliveryFunded', { count: Math.round(goalAmount / 60000) })
                    : t('donor.campaigns.edit.deliveriesFunded', { count: Math.round(goalAmount / 60000) })}
                </p>
              </div>

              {/* End Date */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">
                  {t('donor.campaigns.edit.campaignEndDate')}
                </label>
                <input
                  type="date"
                  className="input-field"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                />
              </div>

              {/* Visibility */}
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isPublic"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="rounded"
                />
                <label htmlFor="isPublic" className="text-sm text-gray-700">
                  {t('donor.campaigns.edit.makePublic')}
                </label>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <button
                  onClick={() => router.back()}
                  className="btn-outline flex-1"
                >
                  {t('general.cancel')}
                </button>
                <button
                  onClick={() => updateMutation.mutate()}
                  disabled={
                    updateMutation.isPending ||
                    !title ||
                    description.length < 50 ||
                    !goalAmount ||
                    !endDate
                  }
                  className="btn-primary flex-1 flex items-center justify-center gap-2"
                >
                  {updateMutation.isPending ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      {t('donor.campaigns.edit.updating')}
                    </>
                  ) : (
                    t('donor.campaigns.edit.updateCampaign')
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
