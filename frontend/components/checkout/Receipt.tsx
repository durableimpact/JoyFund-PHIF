"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, Clock, ExternalLink } from "lucide-react";
import { useCurrentLocale, useI18n } from "@/locales/client";
import {
  PaymentError,
  safeLink,
  type Attempt,
  type checkoutApi,
} from "./payment";

type Props = {
  ready: boolean;
  attempt: Attempt;
  api: ReturnType<typeof checkoutApi>;
  save: (a: Attempt) => void;
  restart: () => void;
  refresh?: () => void;
  token?: string;
};
export default function Receipt({
  ready,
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
      const active = attempt.body ? await api.start(attempt) : attempt;
      if (active !== attempt) save(active);
      const result = await api.status(active);
      if (result.status === "success" || result.status === "failed")
        refresh?.();
      return result;
    },
    enabled: ready && !attempt.blocked,
    gcTime: 0,
    retry: false,
    refetchInterval: (q) =>
      !(
        q.state.error instanceof PaymentError &&
        [404, 409, 410].includes(q.state.error.code)
      ) &&
      q.state.dataUpdateCount + q.state.errorUpdateCount < 15 &&
      (!q.state.data || q.state.data.status === "pending")
        ? Math.min(
            60000,
            10000 *
              2 **
                Math.max(
                  0,
                  q.state.dataUpdateCount + q.state.errorUpdateCount - 1,
                ),
          )
        : false,
    refetchOnWindowFocus: false,
  });
  const result = query.data;
  const success = result?.status === "success",
    failed = result?.status === "failed";
  const url =
    !query.isError && result?.state === "PENDING"
      ? safeLink(attempt)
      : undefined;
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
            {(query.isError || result?.state === "REVIEW") && (
              <p>
                {tr(
                  "Contact JoyFund support before making another payment.",
                  "Contactez le support JoyFund avant tout nouveau paiement.",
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
      {result?.amount && (
        <p className="font-bold">{result.amount.toLocaleString(locale)} XAF</p>
      )}
      {!success && !failed && (
        <>
          {url && (
            <a
              className="btn-primary"
              referrerPolicy="no-referrer"
              href={url}
              onClick={() => {
                sessionStorage.setItem(
                  "joyfund:return",
                  location.pathname + (refresh ? location.search : ""),
                );
              }}
            >
              {tr("Continue with", "Continuer avec")}{" "}
              {attempt.provider === "STRIPE" ? "Stripe" : "CamPay"}{" "}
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
                : tr("Link recurring gift", "Associer le don récurrent")}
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
