"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { ArrowLeft, Heart, Loader2 } from "lucide-react";
import { getCountries } from "react-phone-number-input";
import { toast } from "sonner";
import { donateToCommunity, getIndividualDonationReceipt } from "@/actions/campaigns";
import {
  DEFAULT_PLATFORM_FEE_PERCENTAGE,
  getCurrentFeePolicy,
} from "@/actions/payments";
import { InputPhone } from "@/components/ui/input-phone";
import Navbar from "@/components/shared/Navbar";
import { formatXAF } from "@/lib/utils";
import { useCurrentLocale, useI18n } from "@/locales/client";
import { giveAsCommunities } from "@/lib/give-as-communities";
import Image from "next/image";

const AMOUNTS = [5000, 10000, 25000, 50000, 100000];
const PAYMENT_METHODS = [
  { id: "MTN", labelKey: "donate.paymentMtn", color: "#FFC107" },
  { id: "ORANGE", labelKey: "donate.paymentOrange", color: "#FF5A00" },
  { id: "BANK", labelKey: "donate.paymentBank", color: "#1DB1DB" },
] as const;

type PaymentMethod = (typeof PAYMENT_METHODS)[number]["id"];

function subscribeToSearchChanges(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

function getPaymentStatus() {
  return new URLSearchParams(window.location.search).get("status");
}

function getReceipt() {
  return new URLSearchParams(window.location.search).get("receipt");
}

export default function CommunityDonationForm({
  communitySlug,
}: {
  communitySlug: string;
}) {
  const t = useI18n();
  const locale = useCurrentLocale();
  const community = giveAsCommunities.find((item) => item.slug === communitySlug);
  const individual = communitySlug === "individual";
  const channel = individual ? "individual" : community?.slug;
  const individualPath = "/" + locale + "/donate";
  const { data: session } = useSession();
  const [donorName, setDonorName] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [country, setCountry] = useState("");
  const [groupName, setGroupName] = useState("");
  const [amount, setAmount] = useState(10000);
  const [useCustomAmount, setUseCustomAmount] = useState(false);
  const [message, setMessage] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("MTN");
  const [phoneNumber, setPhoneNumber] = useState("");
  const paymentStatus = useSyncExternalStore(
    subscribeToSearchChanges,
    getPaymentStatus,
    () => null,
  );
  const receipt = useSyncExternalStore(subscribeToSearchChanges, getReceipt, () => null);
  const receiptQuery = useQuery({
    queryKey: ["individual-donation-receipt", receipt],
    queryFn: () => getIndividualDonationReceipt(receipt ?? ""),
    enabled: individual && !!receipt,
    retry: false,
    refetchInterval: (query) =>
      query.state.data === "pending" && query.state.dataUpdateCount < 30 ? 3000 : false,
  });
  const { data: feePolicy } = useQuery({
    queryKey: ["fee-policy-current"],
    queryFn: getCurrentFeePolicy,
  });
  const feePercentage = Number(
    feePolicy?.platform_fee_percentage ?? DEFAULT_PLATFORM_FEE_PERCENTAGE,
  );
  const communityName = community
    ? t(community.nameKey as Parameters<typeof t>[0])
    : "";
  const isDonor = !!(
    session &&
    !session.error &&
    session.user?.role === "DONOR" &&
    session.accessToken &&
    session.expiresAt
  );

  const countries = useMemo(() => {
    const displayNames = new Intl.DisplayNames([locale], { type: "region" });
    return getCountries()
      .map((code) => ({ code, name: displayNames.of(code) || code }))
      .sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [locale]);

  const paymentMutation = useMutation({
    mutationFn: (payload: CommunityDonationCreatePayload) => {
      if (!channel) {
        throw new Error(t("giveAs.donate.errorPayment"));
      }
      return donateToCommunity(
        payload,
        isDonor ? session?.accessToken : undefined,
      );
    },
    onSuccess: (response: Awaited<ReturnType<typeof donateToCommunity>>) => {
      if (response?.payment_link) {
        window.location.assign(response.payment_link);
        return;
      }
      toast.error(t("giveAs.donate.errorPayment"));
    },
    onError: (error: Error) => {
      toast.error(error.message || t("giveAs.donate.errorPayment"));
    },
  });

  const paymentAggregatorFee = Math.round(amount * 0.02);
  const afterAggregator = amount - paymentAggregatorFee;
  const operationsFee = Math.round((afterAggregator * feePercentage) / 100);
  const netContribution = Math.max(afterAggregator - operationsFee, 0);
  if (!channel) return null;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!individual && !country) {
      toast.error(t("giveAs.donate.errorCountry"));
      return;
    }
    if (community?.requiresGroupName && !groupName.trim()) {
      toast.error(t("giveAs.donate.errorGroupName"));
      return;
    }
    if (!isAnonymous && !isDonor && !donorName.trim()) {
      toast.error(t("giveAs.donate.errorName"));
      return;
    }
    if (paymentMethod !== "BANK" && phoneNumber.replace(/\D/g, "").length < 9) {
      toast.error(t("donate.phoneRequired"));
      return;
    }

    const origin = window.location.origin;
    const returnPath = individual ? individualPath : "/" + locale + "/give-as/" + channel + "/donate";
    const returnUrl = origin + returnPath;
    const payload: CommunityDonationCreatePayload = {
      community: channel,
      ...(!individual && { country_of_residence: country, group_name: groupName.trim() }),
      donor_name: isAnonymous ? "Anonymous" : donorName.trim(),
      amount,
      message: message.trim(),
      is_anonymous: isAnonymous,
      payment_method: paymentMethod,
      phone_number:
        paymentMethod === "BANK" ? "" : phoneNumber.replace(/\s/g, ""),
      success_url: individual ? returnUrl : returnUrl + "?status=success",
      failure_url: individual ? returnUrl : returnUrl + "?status=failed",
    };

    paymentMutation.mutate(payload);
  };

  if (individual && receipt) {
    const confirmation = receiptQuery.data;
    const canRestart = confirmation === "success" || confirmation === "failed";
    return (
      <div className="jf-public page-checkout min-h-screen" style={{ background: "var(--background)" }}>
        <Navbar publicUI />
        <main className="mx-auto max-w-2xl px-4 pb-16 pt-28">
          <section className="card space-y-4 p-6">
            <h1 className="text-xl font-black text-[#1A1A2E]">{t("individualDonate.title")}</h1>
            <p role="status">
              {confirmation === "success"
                ? t("giveAs.donate.paymentSuccess")
                : confirmation === "failed"
                  ? t("giveAs.donate.paymentFailed")
                  : receiptQuery.isError
                    ? t("individualDonate.receiptUnavailable")
                    : t("individualDonate.receiptPending")}
            </p>
            {canRestart ? (
              <a href={individualPath} className="btn-primary inline-flex">
                {t("individualDonate.donateAgain")}
              </a>
            ) : (
              <button
                type="button"
                className="btn-outline"
                disabled={receiptQuery.isFetching}
                onClick={() => void receiptQuery.refetch()}
              >
                {t("individualDonate.checkStatus")}
              </button>
            )}
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="jf-public page-checkout min-h-screen" style={{ background: "var(--background)" }}>
      <Navbar publicUI />
      <main className="px-4 pb-16 pt-28">
        <div className="mx-auto max-w-2xl">
          <Link
            href={individual ? "/" + locale : "/" + locale + "/give-as/" + channel}
            className="mb-6 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            {t("donate.back")}
          </Link>

          {community && (
            <div className="card mb-5 flex items-center gap-3 border-l-4 border-primary p-4">
              <span className="flex size-10 shrink-0 items-center justify-center">
                <Image
                  src={community.icon}
                  unoptimized
                  alt=""
                  aria-hidden="true"
                  width={32}
                  height={32}
                  className="size-8 object-contain"
                />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-gray-500">{t("giveAs.donate.community")}</p>
                <p className="truncate text-sm font-bold text-[#1A1A2E]">
                  {communityName}
                </p>
              </div>
            </div>
          )}

          {!individual && paymentStatus && (
            <div
              role="status"
              className={`mb-5 rounded-xl border p-4 text-sm ${
                paymentStatus === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              {paymentStatus === "success"
                ? t("giveAs.donate.paymentSuccess")
                : t("giveAs.donate.paymentFailed")}
            </div>
          )}

          <form onSubmit={onSubmit} className="card space-y-5 p-6">
            <h1 className="text-xl font-black text-[#1A1A2E]">
              {t(individual ? "individualDonate.title" : "giveAs.donate.title")}
            </h1>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-500">
                {t("donate.yourName")}
              </label>
              <input
                className="input-field"
                value={donorName}
                onChange={(event) => setDonorName(event.target.value)}
                placeholder={t("donate.namePlaceholder")}
                disabled={isAnonymous || isDonor}
                autoComplete="name"
              />
              <label className="mt-2 flex items-center gap-2 text-xs text-gray-500">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(event) => setIsAnonymous(event.target.checked)}
                />
                {t("donate.donateAnonymously")}
              </label>
            </div>

            {community && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="residence-country"
                    className="mb-1 block text-xs font-semibold text-gray-500"
                  >
                    {t("giveAs.donate.country")}
                  </label>
                  <select
                    id="residence-country"
                    required
                    className="input-field"
                    value={country}
                    onChange={(event) => setCountry(event.target.value)}
                  >
                    <option value="">{t("giveAs.donate.countryPlaceholder")}</option>
                    {countries.map((option) => (
                      <option key={option.code} value={option.code}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                </div>
                {community.requiresGroupName && (
                  <div>
                    <label
                      htmlFor="group-name"
                      className="mb-1 block text-xs font-semibold text-gray-500"
                    >
                      {t("giveAs.donate.groupName")}
                    </label>
                    <input
                      id="group-name"
                      className="input-field"
                      value={groupName}
                      onChange={(event) => setGroupName(event.target.value)}
                      placeholder={t("giveAs.donate.groupNamePlaceholder")}
                      maxLength={150}
                      required
                    />
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="mb-2 block text-xs font-semibold text-gray-500">
                {t("donate.amountLabel")}
              </label>
              <div className="mb-3 grid grid-cols-3 gap-2">
                {AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setAmount(preset);
                      setUseCustomAmount(false);
                    }}
                    className={`rounded-xl border-2 py-2 text-sm font-bold transition-all ${
                      !useCustomAmount && amount === preset
                        ? "border-primary bg-primary text-white"
                        : "border-gray-200 text-gray-700 hover:border-gray-300"
                    }`}
                  >
                    {formatXAF(preset)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setUseCustomAmount(true)}
                  className={`rounded-xl border-2 py-2 text-sm font-bold transition-all ${
                    useCustomAmount
                      ? "border-secondary bg-secondary text-white"
                      : "border-gray-200 text-gray-700"
                  }`}
                >
                  {t("donate.custom")}
                </button>
              </div>
              {useCustomAmount && (
                <input
                  className="input-field"
                  type="number"
                  min={25}
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(Number(event.target.value))}
                  required
                />
              )}
              {amount < 25 && (
                <p className="mt-1 text-xs text-red-600">
                  {t("donate.minDonation")}
                </p>
              )}

              {amount >= 25 && (
                <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    {t("donate.donationBreakdown")}
                  </p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-600">
                        {t("donate.paymentAggregatorFee")}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatXAF(paymentAggregatorFee)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-600">
                        {t("donate.operationsFee", { pct: feePercentage })}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatXAF(operationsFee)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 border-t border-slate-200 pt-2">
                      <span className="font-semibold text-slate-700">
                        {t("donate.netAmount")}
                      </span>
                      <span className="font-bold text-emerald-700">
                        {formatXAF(netContribution)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-500">
                {t("donate.messageLabel")}{" "}
                <span className="font-normal text-gray-400">
                  {t("donate.messageOptional")}
                </span>
              </label>
              <textarea
                className="input-field resize-none"
                rows={2}
                maxLength={500}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </div>

            <fieldset>
              <legend className="mb-2 text-xs font-semibold text-gray-500">
                {t("donate.paymentMethod")}
              </legend>
              <div className="grid grid-cols-3 gap-3">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    aria-pressed={paymentMethod === method.id}
                    onClick={() => setPaymentMethod(method.id)}
                    className={`rounded-xl border-2 p-3 text-left text-sm font-bold transition-all ${
                      paymentMethod === method.id
                        ? "border-transparent text-white"
                        : "border-gray-200 bg-white text-gray-900"
                    }`}
                    style={
                      paymentMethod === method.id
                        ? { background: method.color, borderColor: method.color }
                        : undefined
                    }
                  >
                    {t(method.labelKey as Parameters<typeof t>[0])}
                  </button>
                ))}
              </div>
            </fieldset>

            {paymentMethod !== "BANK" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-500">
                  {t("donate.mobileMoneyNumber")}
                </label>
                <InputPhone
                  value={phoneNumber}
                  onChange={(value) => setPhoneNumber(value || "")}
                  defaultCountry="CM"
                  placeholder={t("donate.phonePlaceholderMTN")}
                />
                <p className="mt-1 text-xs text-gray-400">
                  {t("donate.phoneHint")}
                </p>
              </div>
            )}

            <button
              type="submit"
              className="btn-primary flex w-full items-center justify-center gap-2 py-3 text-sm"
              disabled={paymentMutation.isPending || amount < 25}
            >
              {paymentMutation.isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  {t("donate.initiatingPayment")}
                </>
              ) : (
                <>
                  <Heart aria-hidden="true" className="size-4" />
                  {t("giveAs.donate.submit")}
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
