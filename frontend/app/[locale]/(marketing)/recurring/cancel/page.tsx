"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { cancelRecurringDonation } from "@/actions/campaigns";
import Navbar from "@/components/shared/Navbar";
import { useI18n } from "@/locales/client";

function CancelRecurringDonationContent() {
  const searchParams = useSearchParams();
  const t = useI18n();
  const token = searchParams.get("token");
  const [cancelled, setCancelled] = useState(false);
  const cancellation = useMutation({
    mutationFn: () => {
      if (!token) throw new Error(t("donate.recurring.cancelInvalid"));
      return cancelRecurringDonation(token);
    },
    onSuccess: () => setCancelled(true),
  });

  return (
    <div className="jf-public page-checkout min-h-screen" style={{ background: "var(--background)" }}>
      <Navbar publicUI />
      <main className="px-4 pb-16 pt-28">
        <section className="card mx-auto max-w-xl space-y-4 p-6">
          <h1 className="text-xl font-black text-[#1A1A2E]">
            {t("donate.recurring.cancelTitle")}
          </h1>
          <p className="text-sm text-gray-600">
            {cancelled
              ? t("donate.recurring.cancelled")
              : token
                ? t("donate.recurring.cancelConfirm")
                : t("donate.recurring.cancelInvalid")}
          </p>
          {!cancelled && token && (
            <button
              type="button"
              className="btn-primary flex items-center justify-center gap-2 px-5 py-3 text-sm"
              disabled={cancellation.isPending}
              onClick={() => cancellation.mutate()}
            >
              {cancellation.isPending && (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              )}
              {t("donate.recurring.cancelButton")}
            </button>
          )}
          {cancellation.isError && (
            <p role="alert" className="text-sm text-red-600">
              {cancellation.error.message ||
                t("donate.recurring.cancelFailed")}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}

export default function CancelRecurringDonationPage() {
  return (
    <Suspense
      fallback={
        <div className="jf-public page-checkout min-h-screen flex items-center justify-center">
          <div className="size-8 animate-spin rounded-full border-2 border-[#1DB1DB] border-t-transparent" />
        </div>
      }
    >
      <CancelRecurringDonationContent />
    </Suspense>
  );
}
