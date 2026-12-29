// Only the server can authorize a payment method or confirm settlement.
export type Frequency = "ONCE" | "WEEKLY" | "MONTHLY";
type Provider = "CAMPAY" | "STRIPE";
type Method = "MOMO" | "CARD";
type Option = {
  provider: Provider;
  method: Method;
  eligible: boolean;
  minimum: number;
  maximum: number;
};
export type Gift = {
  amount: number;
  provider: Provider;
  method: Method;
  locale: string;
  campaign_id?: string;
  community?: string;
  recurring_frequency?: Exclude<Frequency, "ONCE">;
  donor_name: string;
  message: string;
  is_anonymous: boolean;
  phone_number?: string;
  country_of_residence?: string;
  group_name?: string;
};
export type Quote = Pick<Gift, "amount" | "method" | "provider"> & {
  fees?: number;
  net?: number;
};
export type Attempt = {
  receipt?: string;
  provider?: Provider;
  amount?: number;
  link?: string;
  resume?: string;
  blocked?: boolean;
  body?: string;
  identity?: string;
  legacy?: boolean;
};
export function safeLink(a: Attempt) {
  if (!a.link || !a.receipt) return;
  try {
    const u = new URL(a.link);
    if (u.username || u.password || u.port || u.protocol !== "https:") return;
    if (
      a.provider === "STRIPE"
        ? u.hostname === "checkout.stripe.com"
        : a.provider === "CAMPAY" && /\.campay\.(net|com)$/.test(u.hostname)
    )
      return u.href;
  } catch {
    return;
  }
}
export class PaymentError extends Error {
  constructor(public code: number) {
    super("Payment unavailable");
  }
}
const root = process.env.NEXT_PUBLIC_DJANGO_API_URL || "http://localhost:8000";
async function request<T>(
  path: string,
  body?: string,
  token?: string,
): Promise<T> {
  const response = await fetch(root + "/api/" + path + "/", {
    method: body ? "POST" : "GET",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    redirect: "error",
    headers: {
      ...(body && { "Content-Type": "application/json" }),
      ...(token && { Authorization: "Bearer " + token }),
    },
    body,
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new PaymentError(response.status);
  return response.json();
}
type Amount = { amount: number; currency: string };
export function checkoutApi(token?: string, identity?: string) {
  return {
    async options() {
      const data = await request<{
        currency: string;
        minimum: number;
        methods: Option[];
      }>("payments/v1/capabilities");
      if (data.currency !== "XAF") throw Error();
      return data.methods.filter(
        (x) =>
          x.eligible === true &&
          Number.isSafeInteger(x.minimum) &&
          Number.isSafeInteger(x.maximum) &&
          x.minimum >= 25 &&
          x.maximum >= x.minimum &&
          ((x.method === "MOMO" && x.provider === "CAMPAY") ||
            (x.method === "CARD" && x.provider === "STRIPE")),
      );
    },
    async quote(gift: Gift): Promise<Quote> {
      const q = await request<
        Amount & { fee: number | null; net: number | null }
      >("payments/v1/quote", JSON.stringify(gift), token);
      if (q.currency !== "XAF" || q.amount !== gift.amount) throw Error();
      return {
        amount: q.amount,
        method: gift.method,
        provider: gift.provider,
        fees: q.fee ?? undefined,
        net: q.net ?? undefined,
      };
    },
    async start(a: Attempt): Promise<Attempt> {
      if (
        !a.body ||
        identity !== a.identity ||
        Boolean(token) !== Boolean(identity)
      )
        throw Error();
      const data = await request<{
        receipt: string;
        state: string;
        payment_link?: string;
        recurring_resume_token?: string;
      }>("payments/v1/initiate", a.body, token);
      if (typeof data.receipt !== "string" || !data.receipt) throw Error();
      // Discard private form data as soon as the signed receipt is available.
      return {
        receipt: data.receipt,
        amount: a.amount,
        provider: a.provider,
        link: data.state === "PENDING" ? data.payment_link : undefined,
        resume: data.recurring_resume_token,
      };
    },
    async status(a: Attempt) {
      if (!a.receipt) throw Error();
      const body = JSON.stringify({ receipt: a.receipt });
      if (a.legacy) {
        const { status } = await request<{ status: string }>(
          "campaigns/individual-donations/receipt",
          body,
        );
        return {
          status:
            status === "success"
              ? "success"
              : status === "failed"
                ? "failed"
                : "pending",
          retry: status === "failed",
          amount: undefined,
          state: "legacy",
        };
      }
      const data = await request<Amount & { state: string }>(
        "payments/v1/receipt",
        body,
      );
      if (
        data.currency !== "XAF" ||
        !Number.isSafeInteger(data.amount) ||
        data.amount < 25 ||
        (a.amount !== undefined && data.amount !== a.amount)
      )
        throw Error();
      return {
        status:
          data.state === "SUCCESSFUL"
            ? "success"
            : data.state === "FAILED"
              ? "failed"
              : "pending",
        retry: data.state === "FAILED",
        amount: data.amount,
        state: data.state,
      };
    },
    claim: (resume_token: string, access: string) =>
      request(
        "campaigns/recurring-donations/claim",
        JSON.stringify({ resume_token }),
        access,
      ),
  };
}
