"use client";
import { useState, useRef, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, LockKeyhole, Smartphone, CreditCard } from "lucide-react";
import { getCountries } from "react-phone-number-input";
import { useCurrentLocale, useI18n } from "@/locales/client";
import { giveAsCommunities } from "@/lib/give-as-communities";
import { SHARE_A_DRINK_CAMPAIGN_ID } from "@/lib/share-a-drink";
import {
  checkoutApi,
  type Attempt,
  type Frequency,
  type Quote,
} from "./payment";
import { PaymentError, type Gift } from "./payment";
import Receipt from "./Receipt";

type Props = {
  campaign?: string;
  community?: string;
  owner?: string;
  recoveryOnly?: boolean;
  minimum?: number;
  refresh?: () => void;
};
const choice =
  "min-h-11 rounded-xl border border-[#c3d7d1] px-3 py-2 text-sm font-semibold aria-pressed:border-[#086659] aria-pressed:bg-[#e5f6ef] aria-pressed:text-[#08574c] hover:border-[#086659]";
export default function Checkout({
  campaign,
  community,
  owner,
  recoveryOnly,
  minimum = 25,
  refresh,
}: Props) {
  const locale = useCurrentLocale(),
    t = useI18n();
  const tr = (en: string, fr: string) => (locale === "fr" ? fr : en);
  const { data: session, status } = useSession();
  const donor =
    session?.user?.role === "DONOR" && !session.error ? session : null;
  const token = donor?.accessToken || donor?.user?.accessToken;
  const group = giveAsCommunities.find((x) => x.slug === community);
  const drink = campaign === SHARE_A_DRINK_CAMPAIGN_ID && !owner;
  const identity = token ? donor?.user?.id : undefined;
  const storage =
    "joyfund:checkout:" + (owner ? "owner:" : "") + (campaign || community);
  const api = checkoutApi(token, identity);
  const [attempt, setAttempt] = useState<Attempt | null>();
  const [amount, setAmount] = useState(String(owner ? minimum : 10000));
  const [method, setMethod] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("ONCE");
  const [name, setName] = useState(""),
    [anonymous, setAnonymous] = useState(false);
  const [phone, setPhone] = useState(""),
    [country, setCountry] = useState(""),
    [groupName, setGroup] = useState(""),
    [message, setMessage] = useState("");
  const [step, setStep] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [quote, setQuote] = useState<Quote>();
  const lock = useRef(false),
    heading = useRef<HTMLHeadingElement>(null);
  const cap = useQuery({
    queryKey: ["checkout", storage, donor?.user?.id],
    queryFn: api.options,
    enabled: !recoveryOnly && attempt === null && status !== "loading",
    retry: false,
    refetchOnWindowFocus: false,
  });
  const methods =
    cap.data?.filter((x) => frequency === "ONCE" || x.method === "MOMO") ?? [];
  const selected = methods.find((x) => x.method === method) ?? methods[0];
  const min = Math.max(minimum, selected?.minimum ?? 25),
    max = selected?.maximum ?? 99999999;
  const value = Number(amount);
  const format = (v: number) => v.toLocaleString(locale) + " XAF";
  const displayName = anonymous
    ? "Anonymous"
    : owner || donor?.user?.name || name.trim();
  const stages = [
    tr("Gift", "Don"),
    tr("Details", "Détails"),
    tr("Review", "Résumé"),
    tr("Receipt", "Reçu"),
  ];
  const frequencies = {
    ONCE: t("donate.recurring.once"),
    WEEKLY: t("donate.recurring.weekly"),
    MONTHLY: t("donate.recurring.monthly"),
  };
  const title = owner
    ? t("donor.campaigns.create.makeInitialDonation")
    : group
      ? t("giveAs.donate.title")
      : community
        ? t("individualDonate.title")
        : t("donate.makeDonation");
  const label = (m: string) =>
    m === "CARD" ? tr("Card", "Carte") : "MTN MoMo / Orange Money";
  const regions = new Intl.DisplayNames([locale], { type: "region" });
  const mobile = selected?.method !== "CARD";
  function move(n: number) {
    setStep(n);
    setError("");
    requestAnimationFrame(() => heading.current?.focus());
  }
  useEffect(() => {
    const url = new URL(location.href);
    const receipt =
      community === "individual" ? url.searchParams.get("receipt") : null;
    if (receipt || url.searchParams.has("status")) {
      url.searchParams.delete("receipt");
      url.searchParams.delete("status");
      history.replaceState(history.state, "", url);
    }
    const frame = requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storage) || "null");
        if (!saved && receipt)
          sessionStorage.setItem(
            storage,
            JSON.stringify({ receipt, legacy: true }),
          );
        setAttempt(saved || (receipt ? { receipt, legacy: true } : null));
      } catch {
        setAttempt({ blocked: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [storage, community]);
  function save(a: Attempt | null) {
    if (a) sessionStorage.setItem(storage, JSON.stringify(a));
    else sessionStorage.removeItem(storage);
    setAttempt(a);
  }
  async function submit() {
    if (recoveryOnly || lock.current || !selected || (owner && !token)) return;
    if (!/^\d+$/.test(amount) || value < min || value > max)
      return setError(min + " – " + format(max));
    if (step === 0) return move(1);
    if (!displayName || (group?.requiresGroupName && !groupName.trim()))
      return setError(t("giveAs.donate.errorName"));
    const digits = phone.replace(/[\s+-]/g, "").replace(/^237/, "");
    if (mobile && !/^6\d{8}$/.test(digits))
      return setError(t("donate.phoneRequired"));
    const gift: Gift = {
      amount: value,
      method: selected.method,
      provider: selected.provider,
      locale,
      ...(campaign ? { campaign_id: campaign } : { community }),
      ...(frequency !== "ONCE" && { recurring_frequency: frequency }),
      donor_name: displayName,
      is_anonymous: anonymous,
      message: message.trim(),
      ...(mobile && { phone_number: digits }),
      ...(group && {
        country_of_residence: country,
        group_name: groupName.trim(),
      }),
    };
    lock.current = true;
    setBusy(true);
    setError("");
    let pending: Attempt | undefined;
    try {
      if (step === 1) {
        setQuote(await api.quote(gift));
        move(2);
        return;
      }
      if (
        !quote ||
        quote.provider !== selected.provider ||
        quote.method !== selected.method
      )
        return move(0);
      const prior = sessionStorage.getItem(storage);
      if (prior) {
        setAttempt(JSON.parse(prior));
        return;
      }
      const draft = {
        identity,
        provider: selected.provider,
        amount: value,
        body: JSON.stringify({ ...gift, idempotency_key: crypto.randomUUID() }),
      };
      sessionStorage.setItem(storage, JSON.stringify(draft));
      pending = draft;
      save(await api.start(draft));
    } catch (e) {
      if (
        pending &&
        e instanceof PaymentError &&
        [400, 403, 404].includes(e.code)
      ) {
        sessionStorage.removeItem(storage);
        pending = undefined;
        move(0);
      }
      if (pending) setAttempt(pending);
      else
        setError(
          tr(
            "We couldn’t prepare this gift. Check your details and try again.",
            "Impossible de préparer ce don. Vérifiez les informations et réessayez.",
          ),
        );
    } finally {
      if (!pending) lock.current = false;
      setBusy(false);
    }
  }
  if (recoveryOnly && !attempt) return null;
  const current = attempt ? 3 : step;
  return (
    <section className="space-y-5 text-[#15372f] [overflow-wrap:anywhere] [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-[#086659]">
      <ol className="grid grid-cols-4 gap-1.5 text-center text-xs font-semibold">
        {stages.map((s, i) => (
          <li
            key={s}
            aria-current={i === current ? "step" : undefined}
            className={i <= current ? "text-[#086659]" : "text-slate-600"}
          >
            <span
              className={
                "mb-2 block h-1 rounded-full " +
                (i <= current ? "bg-[#086659]" : "bg-[#d5e5de]")
              }
            />
            {s}
          </li>
        ))}
      </ol>
      {attempt ? (
        <Receipt
          attempt={attempt}
          api={api}
          ready={status !== "loading"}
          save={save}
          refresh={refresh}
          token={token}
          restart={() => {
            lock.current = false;
            save(null);
            move(0);
            setPhone("");
            setMessage("");
            setName("");
            setAnonymous(false);
            setFrequency("ONCE");
          }}
        />
      ) : (
        <form
          className={owner ? "space-y-5" : "card space-y-5"}
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <h2
            className="text-2xl font-bold tracking-tight"
            tabIndex={-1}
            ref={heading}
          >
            {step === 0
              ? title
              : step === 1
                ? tr("Your details", "Vos informations")
                : tr("Review your gift", "Vérifiez votre don")}
          </h2>
          {attempt === undefined || cap.isLoading || status === "loading" ? (
            <p role="status">…</p>
          ) : !selected ? (
            <div role="alert">
              {tr(
                "Payments are unavailable for this gift.",
                "Paiement indisponible pour ce don.",
              )}{" "}
              <button
                type="button"
                className="underline"
                onClick={() => void cap.refetch()}
              >
                {t("donate.recurring.retry")}
              </button>
            </div>
          ) : (
            <>
              {step === 0 && (
                <>
                  <fieldset>
                    <legend className="mb-2">{t("donate.amountLabel")}</legend>
                    <div className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {[5000, 10000, 25000, 50000, 100000]
                        .filter((n) => n >= min && n <= max)
                        .map((n) => (
                          <button
                            key={n}
                            type="button"
                            className={choice}
                            aria-pressed={value === n}
                            onClick={() => setAmount(String(n))}
                          >
                            {n.toLocaleString(locale)}
                          </button>
                        ))}
                    </div>
                    <label className="relative block">
                      <span className="sr-only">{t("donate.custom")}</span>
                      <input
                        className="input-field w-full !pr-16 text-lg"
                        inputMode="numeric"
                        required
                        pattern="[0-9]+"
                        maxLength={8}
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2">
                        XAF
                      </span>
                    </label>
                    <p className="mt-1 text-xs text-gray-500">
                      {format(min)} – {format(max)}
                    </p>
                    {campaign &&
                      value >= 6000 &&
                      value >= min &&
                      value <= max && (
                        <p className="text-sm text-gray-500">
                          ≈{" "}
                          {(value / 60000).toLocaleString(locale, {
                            maximumFractionDigits: 2,
                          })}{" "}
                          {value === 60000
                            ? t("donate.safeDeliveries")
                            : t("donate.safeDeliveriesPlural")}
                        </p>
                      )}
                  </fieldset>
                  {drink && cap.data?.some((m) => m.method === "MOMO") && (
                    <fieldset>
                      <legend className="mb-2">
                        {t("donate.recurring.frequency")}
                      </legend>
                      <div className="flex flex-wrap gap-2">
                        {(Object.keys(frequencies) as Frequency[]).map((f) => (
                          <button
                            key={f}
                            type="button"
                            aria-pressed={frequency === f}
                            className={choice}
                            onClick={() => setFrequency(f)}
                          >
                            {frequencies[f]}
                          </button>
                        ))}
                      </div>
                      {frequency !== "ONCE" && (
                        <p className="mt-2 text-sm">
                          {t("donate.recurring.firstPromptNow")}{" "}
                          {t("donate.recurring.mobileMoneyOnly")}
                        </p>
                      )}
                    </fieldset>
                  )}
                  <fieldset>
                    <legend className="mb-2">
                      {t("donate.paymentMethod")}
                    </legend>
                    <div className="flex flex-wrap gap-2">
                      {methods.map((m) => {
                        const Icon =
                          m.method === "CARD" ? CreditCard : Smartphone;
                        return (
                          <button
                            key={m.method}
                            type="button"
                            aria-pressed={selected === m}
                            className={
                              choice +
                              " flex flex-auto items-center justify-center gap-2 !py-4"
                            }
                            onClick={() => setMethod(m.method)}
                          >
                            <Icon size={18} />
                            {label(m.method)}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                </>
              )}
              {step === 1 && (
                <>
                  {!owner && (
                    <div>
                      <label>
                        {t("donate.yourName")}
                        <input
                          className="input-field mt-1 w-full"
                          autoComplete="name"
                          disabled={anonymous || !!donor?.user?.name}
                          required
                          maxLength={100}
                          value={anonymous ? "" : donor?.user?.name || name}
                          onChange={(e) => setName(e.target.value)}
                        />
                      </label>
                      <label className="mt-2 flex min-h-10 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={anonymous}
                          onChange={(e) => setAnonymous(e.target.checked)}
                        />
                        {t("donate.donateAnonymously")}
                      </label>
                    </div>
                  )}
                  {group && (
                    <>
                      <label className="block">
                        {t("giveAs.donate.country")}
                        <select
                          required
                          className="input-field mt-1 w-full"
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                        >
                          <option value="">
                            {t("giveAs.donate.countryPlaceholder")}
                          </option>
                          {getCountries()
                            .map((code) => ({
                              code,
                              name: regions.of(code) || code,
                            }))
                            .sort((a, b) =>
                              a.name.localeCompare(b.name, locale),
                            )
                            .map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      {group.requiresGroupName && (
                        <label className="block">
                          {t("giveAs.donate.groupName")}
                          <input
                            className="input-field mt-1 w-full"
                            required
                            maxLength={150}
                            value={groupName}
                            onChange={(e) => setGroup(e.target.value)}
                          />
                        </label>
                      )}
                    </>
                  )}
                  {mobile && (
                    <label className="block">
                      {label(selected.method)} · {t("donate.mobileMoneyNumber")}
                      <input
                        type="tel"
                        autoComplete="tel"
                        className="input-field mt-1 w-full"
                        placeholder="+237 6XX XXX XXX"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </label>
                  )}
                  <label className="block">
                    {t("donate.messageLabel")} {t("donate.messageOptional")}
                    <textarea
                      className="input-field mt-1 w-full"
                      rows={2}
                      maxLength={2000}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                    />
                  </label>
                </>
              )}
              {step === 2 && quote && (
                <>
                  <div className="space-y-3 rounded-2xl bg-[#eff8f3] p-5">
                    <p className="text-3xl font-bold">{format(value)}</p>
                    <p>
                      {label(selected.method)} · {frequencies[frequency]}
                    </p>
                    <p>
                      {anonymous ? t("donate.donateAnonymously") : displayName}{" "}
                      {groupName} {country}
                    </p>
                    {mobile && <p>••• {phone.slice(-3)}</p>}
                    {message && <p>{message}</p>}
                    <hr />
                    <p className="text-sm">
                      {tr("Estimated fees", "Frais estimés")} ·{" "}
                      {quote.fees == null
                        ? tr(
                            "Confirmed after settlement",
                            "Confirmés après règlement",
                          )
                        : format(quote.fees)}
                    </p>
                    {quote.net != null && (
                      <p>
                        {tr("Estimated contribution", "Contribution estimée")} ·{" "}
                        {format(quote.net)}
                      </p>
                    )}
                  </div>
                  <p className="flex gap-2 text-sm">
                    <LockKeyhole size={18} className="shrink-0" />
                    {tr(
                      "Complete payment securely with ",
                      "Finalisez le paiement sécurisé avec ",
                    )}
                    {mobile ? "CamPay." : "Stripe."}
                  </p>
                </>
              )}
              {error && (
                <p role="alert" className="text-red-800">
                  {error}
                </p>
              )}
              <div className="flex items-center gap-3">
                {step > 0 && (
                  <button
                    type="button"
                    className="min-h-11 px-2 font-semibold"
                    disabled={busy}
                    onClick={() => move(step - 1)}
                  >
                    {t("donate.back")}
                  </button>
                )}
                <button
                  type="submit"
                  className="btn-primary flex-1"
                  disabled={busy}
                >
                  {busy
                    ? "…"
                    : step === 2
                      ? frequency === "ONCE"
                        ? t("donate.donateAmount", { amount: format(value) })
                        : t("donate.recurring.commit")
                      : step === 1
                        ? tr("Review gift", "Vérifier le don")
                        : tr("Continue", "Continuer")}
                  <ArrowRight size={17} />
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </section>
  );
}
