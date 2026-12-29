"use client";
import { useState, Suspense, useRef, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { ArrowLeft, Heart, Loader2 } from "lucide-react";
import Navbar from "@/components/shared/Navbar";
import { Helmet } from "react-helmet-async";
import { Confetti, type ConfettiRef } from "@/components/ui/confetti";
import { formatXAF } from "@/lib/utils";
import {
  claimRecurringDonation,
  donateToCampaign,
  getCampaign,
} from "@/actions/campaigns";
import {
  DEFAULT_PLATFORM_FEE_PERCENTAGE,
  getCurrentFeePolicy,
} from "@/actions/payments";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { InputPhone } from "@/components/ui/input-phone";
import { toast } from "sonner";
import { DetailPageSkeleton } from "@/components/shared/PageSkeletons";
import { useCurrentLocale, useI18n } from "@/locales/client";
import { SHARE_A_DRINK_CAMPAIGN_ID } from "@/lib/share-a-drink";

const PAYMENT_METHODS = [
  {
    id: "MTN",
    labelKey: "donate.paymentMtn",
    color: "#FFC107",
    prefix: "67, 65, 68",
  },
  {
    id: "ORANGE",
    labelKey: "donate.paymentOrange",
    color: "#FF5A00",
    prefix: "69, 65",
  },
  {
    id: "BANK",
    labelKey: "donate.paymentBank",
    color: "#1DB1DB",
    prefix: "",
  },
];

const AMOUNTS = [5000, 10000, 25000, 50000, 100000];

const donateSchema = z
  .object({
    donorName: z.string().optional(),
    isAnonymous: z.boolean(),
    amount: z.number().min(25, "donate.minDonation"),
    message: z.string().optional(),
    paymentMethod: z.enum(["MTN", "ORANGE", "BANK"] as const),
    phoneNumber: z.string().optional(),
  })
  .refine(
    (data) => {
      if (
        !data.isAnonymous &&
        (!data.donorName || data.donorName.trim() === "")
      ) {
        return false;
      }
      return true;
    },
    {
      message: "donate.nameRequired",
      path: ["donorName"],
    },
  )
  .refine(
    (data) => {
      if (data.paymentMethod !== "BANK") {
        return !!data.phoneNumber && data.phoneNumber.length >= 9;
      }
      return true;
    },
    {
      message: "donate.phoneRequired",
      path: ["phoneNumber"],
    },
  );

type DonateFormValues = z.infer<typeof donateSchema>;
type RecurringFrequency = "WEEKLY" | "MONTHLY";

function DonatePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const t = useI18n();
  const translateKey = (key: string) => t(key as Parameters<typeof t>[0]);
  const searchParams = useSearchParams();
  const confettiRef = useRef<ConfettiRef>(null);
  const { data: session } = useSession();
  const isDonor = !!(
    session &&
    !session?.error &&
    session?.user?.role === "DONOR" &&
    (session as any)?.accessToken &&
    session?.expiresAt &&
    Date.now() < session.expiresAt
  );
  const accessToken = isDonor ? session.accessToken : undefined;

  // Check payment status from URL
  const paymentStatus = searchParams.get("status");
  const [showStatusMessage, setShowStatusMessage] = useState(!!paymentStatus);
  const [useCustom, setUseCustom] = useState(false);
  const [recurringFrequency, setRecurringFrequency] =
    useState<RecurringFrequency | null>(null);
  const recurringStorageKey = `joyfund:recurring-setup:${id}`;
  const [recurringResumeToken, setRecurringResumeToken] = useState<string | null>(
    null,
  );
  const [recurringClaimed, setRecurringClaimed] = useState(false);
  const claimAttemptedToken = useRef<string | null>(null);
  const locale = useCurrentLocale();

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors },
  } = useForm<DonateFormValues>({
    resolver: zodResolver(donateSchema),
    defaultValues: {
      isAnonymous: false,
      amount: 10000,
      paymentMethod: "MTN",
      donorName: "",
      message: "",
      phoneNumber: "",
    },
  });

  const amount = watch("amount");
  const isAnonymous = watch("isAnonymous");
  const paymentMethod = watch("paymentMethod");
  const isShareADrink = id === SHARE_A_DRINK_CAMPAIGN_ID;
  const selectedRecurringFrequency = isShareADrink ? recurringFrequency : null;

  const {
    mutate: claimRecurring,
    isPending: isClaimingRecurring,
    isError: recurringClaimFailed,
    error: recurringClaimError,
  } = useMutation({
    mutationFn: (token: string) => {
      if (!accessToken) {
        throw new Error(t("donate.recurring.accountRequired"));
      }
      return claimRecurringDonation(token, accessToken);
    },
    onSuccess: () => {
      window.sessionStorage.removeItem(recurringStorageKey);
      setRecurringResumeToken(null);
      setRecurringClaimed(true);
      toast.success(t("donate.recurring.accountLinked"));
    },
    onError: (error: Error) => {
      toast.error(error.message || t("donate.recurring.claimFailed"));
    },
  });

  useEffect(() => {
    setRecurringResumeToken(window.sessionStorage.getItem(recurringStorageKey));
  }, [recurringStorageKey]);

  useEffect(() => {
    if (paymentStatus === "failed") {
      window.sessionStorage.removeItem(recurringStorageKey);
      setRecurringResumeToken(null);
      return;
    }
    if (
      paymentStatus === "success" &&
      recurringResumeToken &&
      accessToken &&
      claimAttemptedToken.current !== recurringResumeToken
    ) {
      claimAttemptedToken.current = recurringResumeToken;
      claimRecurring(recurringResumeToken);
    }
  }, [
    accessToken,
    claimRecurring,
    paymentStatus,
    recurringResumeToken,
    recurringStorageKey,
  ]);

  // Trigger confetti on success
  useEffect(() => {
    if (paymentStatus === "success" && confettiRef.current) {
      setTimeout(() => {
        confettiRef.current?.fire({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });
      }, 300);
    }
  }, [paymentStatus]);

  // Fetch campaign with React Query
  const { data: campaign, isLoading } = useQuery({
    queryKey: ["campaign", id],
    queryFn: async () => await getCampaign(id as string),
    enabled: !!id,
  });

  const { data: feePolicy } = useQuery({
    queryKey: ["fee-policy-current"],
    queryFn: getCurrentFeePolicy,
  });

  const platformFeePct = Number(
    feePolicy?.platform_fee_percentage ?? DEFAULT_PLATFORM_FEE_PERCENTAGE,
  );
  const paymentAggregatorFee = Math.round(amount * 0.02);
  const afterAggregator = amount - paymentAggregatorFee;
  const operationsFee = Math.round(afterAggregator * platformFeePct / 100);
  const totalFees = paymentAggregatorFee + operationsFee;
  const netContribution = Math.max(afterAggregator - operationsFee, 0);

  // Use mutation for donation
  const donateMutation = useMutation({
    mutationFn: async (payload: DonationCreatePayload) => {
      return await donateToCampaign(id as string, payload, accessToken);
    },
    onSuccess: (response) => {
      if (response?.payment_link) {
        if (selectedRecurringFrequency && !isDonor) {
          if (!response.recurring_resume_token) {
            toast.error(t("donate.recurring.setupUnavailable"));
            return;
          }
          window.sessionStorage.setItem(
            recurringStorageKey,
            response.recurring_resume_token,
          );
        }
        window.location.href = response.payment_link;
      } else {
        toast.error(t("donate.paymentLinkUnavailable"));
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || t("donate.paymentFailedRetry"));
    },
  });

  const onSubmit = (data: DonateFormValues) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const payload: DonationCreatePayload = {
      donor_name: data.isAnonymous ? "Anonymous" : data.donorName,
      amount: data.amount,
      message: data.message || undefined,
      is_anonymous: data.isAnonymous,
      payment_method: data.paymentMethod,
      phone_number: data.paymentMethod === "BANK" ? "" : (data.phoneNumber || "").replace(/\s/g, ""),
      recurring_frequency: selectedRecurringFrequency || undefined,
      success_url: `${origin}/${locale}/campaign/${id}/donate/?status=success`,
      failure_url: `${origin}/${locale}/campaign/${id}/donate/?status=failed`,
    };

    donateMutation.mutate(payload);
  };

  const retryRecurringClaim = () => {
    if (!recurringResumeToken) return;
    claimAttemptedToken.current = recurringResumeToken;
    claimRecurring(recurringResumeToken);
  };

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

  const color = "#1DB1DB";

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
      {paymentStatus === "success" && (
        <Confetti
          ref={confettiRef}
          manualstart={true}
          className="fixed inset-0 pointer-events-none"
        />
      )}
      <Navbar publicUI />
      <div className="pt-24 pb-16 px-4">
        <div className="max-w-xl mx-auto">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1 text-gray-500 text-sm mb-6 hover:text-gray-700"
          >
            <ArrowLeft size={16} /> {t("donate.back")}
          </button>

          {/* Campaign summary */}
          {campaign && (
            <div
              className="card p-4 flex items-center gap-3 mb-5"
              style={{ borderLeft: `4px solid ${color}` }}
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shrink-0"
                style={{ background: color }}
              >
                <Heart size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm text-[#1A1A2E] truncate">
                  {campaign.title}
                </p>
                <p className="text-xs text-gray-500">
                  {formatXAF(campaign.total_net_raised || 0)} {t("campaignDetail.raisedOf")}{" "}
                  {formatXAF(campaign.goal_amount || 0)}
                </p>
              </div>
            </div>
          )}

          {/* Payment status message */}
          {showStatusMessage && paymentStatus && (
            <div
              className={`card p-4 mb-5 border-l-4 flex items-start justify-between ${
                paymentStatus === "success"
                  ? "bg-emerald-50 border-emerald-300"
                  : "bg-red-50 border-red-300"
              }`}
            >
              <div className="flex-1">
                <p
                  className={`font-bold text-sm ${
                    paymentStatus === "success"
                      ? "text-emerald-900"
                      : "text-red-900"
                  }`}
                >
                  {paymentStatus === "success"
                    ? t("donate.paymentSuccessful")
                    : t("donate.paymentFailed")}
                </p>
                <p
                  className={`text-xs mt-1 ${
                    paymentStatus === "success"
                      ? "text-emerald-700"
                      : "text-red-700"
                  }`}
                >
                  {paymentStatus === "success"
                    ? t("donate.paymentSuccessMsg")
                    : t("donate.paymentFailedMsg")}
                </p>
              </div>
              <button
                onClick={() => setShowStatusMessage(false)}
                className={`text-xs font-semibold ml-3 px-2 py-1 rounded ${
                  paymentStatus === "success"
                    ? "text-emerald-600 hover:bg-emerald-100"
                    : "text-red-600 hover:bg-red-100"
                }`}
              >
                {t("donate.dismiss")}
              </button>
            </div>
          )}

          {paymentStatus === "success" &&
            recurringResumeToken &&
            !isDonor && (
              <div className="card mb-5 border-l-4 border-primary p-4">
                <p className="font-bold text-sm text-[#1A1A2E]">
                  {t("donate.recurring.accountRequired")}
                </p>
                <p className="mt-1 text-xs text-gray-600">
                  {t("donate.recurring.finishSetup")}
                </p>
                <div className="mt-3 flex flex-wrap gap-3 text-sm font-semibold">
                  <Link
                    className="text-primary hover:underline"
                    href={`/${locale}/login?redirect=${encodeURIComponent(`/${locale}/campaign/${id}/donate/?status=success`)}`}
                  >
                    {t("auth.login.button")}
                  </Link>
                  <Link
                    className="text-primary hover:underline"
                    href={`/${locale}/register?redirect=${encodeURIComponent(`/${locale}/campaign/${id}/donate/?status=success`)}`}
                  >
                    {t("auth.register.button")}
                  </Link>
                </div>
              </div>
            )}

          {paymentStatus === "success" && recurringResumeToken && isDonor && (
            <div className="card mb-5 border-l-4 border-primary p-4">
              <p className="font-bold text-sm text-[#1A1A2E]">
                {isClaimingRecurring
                  ? t("donate.recurring.confirming")
                  : recurringClaimFailed
                    ? recurringClaimError?.message ||
                      t("donate.recurring.claimFailed")
                    : t("donate.recurring.finishSetup")}
              </p>
              {recurringClaimFailed && (
                <button
                  type="button"
                  className="mt-3 text-sm font-semibold text-primary hover:underline"
                  onClick={retryRecurringClaim}
                >
                  {t("donate.recurring.retry")}
                </button>
              )}
            </div>
          )}

          {paymentStatus === "success" && recurringClaimed && (
            <div className="card mb-5 border-l-4 border-emerald-500 p-4 text-sm text-emerald-800">
              {t("donate.recurring.accountLinked")}
            </div>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="card p-6 space-y-5"
          >
            <h1 className="text-xl font-black text-[#1A1A2E]">
              {t("donate.makeDonation")}
            </h1>

            {/* Donor name */}
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">
                {t("donate.yourName")}
              </label>
              <input
                {...register("donorName")}
                className={`input-field ${errors.donorName ? "border-red-500" : ""}`}
                placeholder={t("donate.namePlaceholder")}
                disabled={isAnonymous}
              />
              {errors.donorName && (
                <p className="text-red-500 text-[10px] mt-1">
                  {errors.donorName.message && translateKey(errors.donorName.message)}
                </p>
              )}
              <div className="flex items-center gap-2 mt-2">
                <input type="checkbox" id="anon" {...register("isAnonymous")} />
                <label htmlFor="anon" className="text-xs text-gray-500">
                  {t("donate.donateAnonymously")}
                </label>
              </div>
            </div>

            {/* Amount */}
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-2 block">
                {t("donate.amountLabel")}
              </label>
              <div className="grid grid-cols-3 gap-2 mb-3">
                {AMOUNTS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => {
                      setValue("amount", a);
                      setUseCustom(false);
                    }}
                    className={`py-2 rounded-xl text-sm font-bold border-2 transition-all ${!useCustom && amount === a ? "text-white" : "border-gray-200 text-gray-700 hover:border-gray-300"}`}
                    style={
                      !useCustom && amount === a
                        ? {
                            background: "var(--primary)",
                            borderColor: "var(--primary)",
                          }
                        : {}
                    }
                  >
                    {formatXAF(a)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setUseCustom(true)}
                  className={`py-2 rounded-xl text-sm font-bold border-2 transition-all ${useCustom ? "text-white" : "border-gray-200 text-gray-700"}`}
                  style={
                    useCustom
                      ? {
                          background: "var(--secondary)",
                          borderColor: "var(--secondary)",
                        }
                      : {}
                  }
                >
                  {t("donate.custom")}
                </button>
              </div>
              {useCustom && (
                <input
                  className={`input-field ${errors.amount ? "border-red-500" : ""}`}
                  type="number"
                  min={25}
                  step={25}
                  placeholder={t("donate.customPlaceholder")}
                  value={amount}
                  onChange={(e) => setValue("amount", Number(e.target.value))}
                />
              )}
              {errors.amount && (
                <p className="text-red-500 text-[10px] mt-1">
                  {errors.amount.message && translateKey(errors.amount.message)}
                </p>
              )}

              {amount > 0 && (
                <p className="text-xs text-emerald-600 font-medium mt-1">
                  = {Math.round((amount / 60000) * 10) / 10}{" "}
                  {Math.round(amount / 60000) === 1
                    ? t("donate.safeDeliveries")
                    : t("donate.safeDeliveriesPlural")}
                </p>
              )}

              {amount > 0 && (
                <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      {t("donate.donationBreakdown")}
                    </p>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">
                          {t("donate.paymentAggregatorFee")}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {formatXAF(paymentAggregatorFee)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">
                          {t("donate.operationsFee", { pct: platformFeePct })}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {formatXAF(operationsFee)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                        <span className="font-semibold text-slate-700">
                          {t("donate.totalFees")}
                        </span>
                        <span className="font-bold text-slate-900">
                          {formatXAF(totalFees)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white border border-emerald-100 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 mb-1">
                      {t("donate.whatSupports")}
                    </p>
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="text-sm text-slate-600">
                          {t("donate.netAmount")}
                        </p>
                        <p className="text-2xl font-black text-emerald-700">
                          {formatXAF(netContribution)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-500">
                          {amount > 0
                            ? Math.round((netContribution / amount) * 100)
                            : 0}{" "}
                          {t("donate.ofYourDonation")}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatXAF(amount)} {t("donate.totalDonation")}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {isShareADrink && (
              <fieldset>
                <legend className="mb-2 block text-xs font-semibold text-gray-500">
                  {t("donate.recurring.frequency")}
                </legend>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    [null, t("donate.recurring.once")],
                    ["WEEKLY", t("donate.recurring.weekly")],
                    ["MONTHLY", t("donate.recurring.monthly")],
                  ] as const).map(([frequency, label]) => (
                    <button
                      key={frequency || "once"}
                      type="button"
                      aria-pressed={recurringFrequency === frequency}
                      onClick={() => {
                        setRecurringFrequency(frequency);
                        if (frequency && paymentMethod === "BANK") {
                          setValue("paymentMethod", "MTN");
                        }
                      }}
                      className={`rounded-xl border-2 px-2 py-3 text-sm font-semibold transition-colors ${
                        recurringFrequency === frequency
                          ? "border-primary bg-primary text-white"
                          : "border-gray-200 text-gray-700 hover:border-gray-300"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {recurringFrequency && (
                  <p className="mt-2 text-xs text-gray-500">
                    {t("donate.recurring.firstPromptNow")}
                  </p>
                )}
              </fieldset>
            )}

            {/* Message */}
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">
                {t("donate.messageLabel")}{" "}
                <span className="font-normal text-gray-400">
                  {t("donate.messageOptional")}
                </span>
              </label>
              <textarea
                {...register("message")}
                className="input-field resize-none"
                rows={2}
                placeholder={t("donate.messagePlaceholder")}
              />
            </div>

            {/* Payment method */}
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-2 block">
                {t("donate.paymentMethod")}
              </label>
              <div className="grid grid-cols-3 gap-3">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    disabled={!!recurringFrequency && pm.id === "BANK"}
                    onClick={() =>
                      setValue("paymentMethod", pm.id as "MTN" | "ORANGE" | "BANK")
                    }
                    className={`p-3 rounded-xl border-2 text-left transition-all disabled:cursor-not-allowed disabled:opacity-40 ${paymentMethod === pm.id ? "text-white" : "border-gray-200 bg-white"}`}
                    style={
                      paymentMethod === pm.id
                        ? { background: pm.color, borderColor: pm.color }
                        : {}
                    }
                  >
                    <div
                      className={`font-bold text-sm ${paymentMethod === pm.id ? "text-white" : "text-gray-900"}`}
                    >
                      {translateKey(pm.labelKey)}
                    </div>
                    <div
                      className={`text-xs mt-0.5 ${paymentMethod === pm.id ? "text-white/80" : "text-gray-500"}`}
                    >
                      {pm.prefix && t("donate.paymentPrefixes", { prefix: pm.prefix })}
                    </div>
                  </button>
                ))}
              </div>
              {recurringFrequency && (
                <p className="mt-2 text-xs text-gray-500">
                  {t("donate.recurring.mobileMoneyOnly")}
                </p>
              )}
              {errors.paymentMethod && (
                <p className="text-red-500 text-[10px] mt-1">
                  {errors.paymentMethod.message && translateKey(errors.paymentMethod.message)}
                </p>
              )}
            </div>

            {/* Phone number */}
            {paymentMethod !== "BANK" && (
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">
                {t("donate.mobileMoneyNumber")}
              </label>
              <Controller
                name="phoneNumber"
                control={control}
                render={({ field }) => (
                  <InputPhone
                    {...field}
                    defaultCountry="CM"
                    placeholder={
                      paymentMethod === "MTN"
                        ? t("donate.phonePlaceholderMTN")
                        : t("donate.phonePlaceholderOrange")
                    }
                    className={errors.phoneNumber ? "border-red-500" : ""}
                  />
                )}
              />
              {errors.phoneNumber && (
                <p className="text-red-500 text-[10px] mt-1">
                  {errors.phoneNumber.message && translateKey(errors.phoneNumber.message)}
                </p>
              )}
              <p className="text-xs text-gray-400 mt-1">
                {t("donate.phoneHint")}
              </p>
            </div>
            )}

            <button
              type="submit"
              className="btn-primary w-full text-sm py-3 flex items-center justify-center gap-2"
              disabled={donateMutation.isPending || !amount}
            >
              {donateMutation.isPending ? (
                <>
                  <Loader2 size={16} className="animate-spin" />{" "}
                  {t("donate.initiatingPayment")}
                </>
              ) : (
                recurringFrequency
                  ? t("donate.recurring.commit")
                  : t("donate.donateAmount", { amount: formatXAF(amount || 0) })
              )}
            </button>

            <p className="text-center text-xs text-gray-400 leading-relaxed">
              {t("donate.feeBreakdown", {
                pct: platformFeePct,
                remaining: 100 - 2 - platformFeePct,
              })}
            </p>
          </form>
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
          <div className="w-8 h-8 border-2 border-[#1DB1DB] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <DonatePage />
    </Suspense>
  );
}
