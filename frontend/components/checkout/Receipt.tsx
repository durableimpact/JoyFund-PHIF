"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, Clock, ExternalLink } from "lucide-react";
import { useCurrentLocale, useI18n } from "@/locales/client";
import { safeLink, type Attempt, type checkoutApi } from "./payment";

type Props = {
  attempt: Attempt;
  api: ReturnType<typeof checkoutApi>;
  save: (a: Attempt) => void;
  restart: () => void;
  refresh?: () => void;
  token?: string;
};
export default function Receipt({
  attempt,
  api,
  save,
  restart,
  refresh,
  token,
}: Props) {
  const t = useI18n(),
    locale = useCurrentLocale();
  const tr = (en: string, fr: string) => (locale === "fr" ? fr : en);
  const [claim, setClaim] = useState("");
  const [id] = useState(() => crypto.randomUUID());
  const query = useQuery({
    queryKey: ["gift-status", id],
    queryFn: async () => {
      const result = await api.status(attempt);
      if (result.status === "success" || result.status === "failed")
        refresh?.();
      return result;
    },
    enabled: !attempt.blocked,
    gcTime: 0,
    retry: false,
    refetchInterval: (q) =>
      q.state.dataUpdateCount + q.state.errorUpdateCount < 30 &&
      (!q.state.data || q.state.data.status === "pending")
        ? 4000
        : false,
    refetchOnWindowFocus: (q) => q.state.data?.status !== "success",
  });
  const result = query.data;
  const success = result?.status === "success",
    failed = result?.status === "failed";
  const url = safeLink(attempt);
  const back = encodeURIComponent(location.pathname);
  async function link() {
    if (!token || !attempt.resume) return;
    setClaim("pending");
    try {
      await api.claim(attempt.resume, token);
      save({ ...attempt, resume: undefined });
      setClaim("linked");
    } catch {
      setClaim("error");
    }
  }
  return (
    <div className="giving-outcome card space-y-4 p-5">
      <div role="status" className="space-y-3">
        {success ? (
          <CircleCheck className="text-[#086659]" size={32} />
        ) : (
          <Clock size={30} />
        )}
        <h2 className="text-xl font-bold">
          {success
            ? t("donate.paymentSuccessful")
            : failed
              ? t("donate.paymentFailed")
              : tr("Waiting for confirmation", "En attente de confirmation")}
        </h2>
        {success ? (
          <p>{t("donate.paymentSuccessMsg")}</p>
        ) : failed ? (
          <p>
            {result.retry
              ? t("donate.paymentFailedRetry")
              : tr(
                  "Contact JoyFund before trying again.",
                  "Contactez JoyFund avant de réessayer.",
                )}
          </p>
        ) : (
          <>
            {(query.isError || attempt.blocked) && (
              <p>{t("individualDonate.receiptUnavailable")}</p>
            )}
            {attempt.prompt && (
              <p>
                {tr(
                  "Approve the request on your phone.",
                  "Confirmez la demande sur votre téléphone.",
                )}
              </p>
            )}
            <p>
              {tr(
                "If you closed the payment page, check this gift before paying again.",
                "Si vous avez fermé la page de paiement, vérifiez ce don avant de payer à nouveau.",
              )}
            </p>
          </>
        )}
      </div>
      {!success && !failed && (
        <>
          {url && (
            <a className="btn-primary" referrerPolicy="no-referrer" href={url}>
              {tr("Continue with", "Continuer avec")} {attempt.provider}{" "}
              <ExternalLink size={16} />
            </a>
          )}
          {!attempt.blocked && (
            <button
              type="button"
              className="btn-secondary"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              {t("individualDonate.checkStatus")}
            </button>
          )}
        </>
      )}
      {success && attempt.resume && (
        <>
          <p>{t("donate.recurring.finishSetup")}</p>
          {token ? (
            <button
              type="button"
              className="btn-primary"
              disabled={claim === "pending"}
              onClick={link}
            >
              {claim === "error"
                ? t("donate.recurring.retry")
                : t("donate.recurring.finishSetup")}
            </button>
          ) : (
            <div className="flex gap-4 underline">
              <a href={`/${locale}/login?redirect=${back}`}>
                {t("auth.login.button")}
              </a>
              <a href={`/${locale}/register?redirect=${back}`}>
                {t("auth.register.button")}
              </a>
            </div>
          )}
          {claim === "error" && (
            <p role="alert">{t("donate.recurring.claimFailed")}</p>
          )}
        </>
      )}
      {claim === "linked" && <p>{t("donate.recurring.accountLinked")}</p>}
      {success && refresh ? (
        <button type="button" className="btn-primary" onClick={refresh}>
          {t("individualDonate.checkStatus")}
        </button>
      ) : (
        ((success && !attempt.resume) || (failed && result.retry)) && (
          <button type="button" className="btn-primary" onClick={restart}>
            {success
              ? t("individualDonate.donateAgain")
              : t("donate.recurring.retry")}
          </button>
        )
      )}
    </div>
  );
}
