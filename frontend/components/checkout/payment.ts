// UI models only. The fixture transport is restricted to isolated browser tests.
export type Frequency = "ONCE" | "WEEKLY" | "MONTHLY";
type Provider = "CamPay" | "Stripe";
type Method = "MTN" | "ORANGE" | "CARD";
type Option = {
  method: Method;
  provider: Provider;
  recurring: boolean;
  prompt: boolean;
};
type Gift = {
  method: Method;
  provider: Provider;
  amount: number;
  frequency: Frequency;
};
export type Quote = Gift & { fees?: number; net?: number };
export type Attempt = {
  receipt?: string;
  key?: string;
  provider?: Provider;
  frequency?: Frequency;
  link?: string;
  prompt?: boolean;
  resume?: string;
  blocked?: boolean;
};
type Scope = { campaign?: string; community?: string; initial: boolean };
export function safeLink(a: Attempt) {
  if (!a.link || !a.receipt) return;
  try {
    const u = new URL(a.link);
    if (u.username || u.password || u.port || u.protocol !== "https:") return;
    if (
      (a.provider === "Stripe" && u.hostname === "checkout.stripe.com") ||
      (a.provider === "CamPay" &&
        ["www.campay.net", "campay.net", "demo.campay.net"].includes(
          u.hostname,
        ))
    )
      return u.href;
  } catch {
    return;
  }
}
export function checkoutApi(scope: Scope, token?: string) {
  async function fixture<T>(
    operation: string,
    data: unknown,
    access = token,
  ): Promise<T> {
    if (
      process.env.NEXT_PUBLIC_DJANGO_API_URL !== "http://localhost:8000" ||
      location.hostname !== "127.0.0.1"
    )
      throw Error();
    const response = await fetch("/__checkout_fixture__/" + operation, {
      method: "POST",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      headers: {
        "Content-Type": "application/json",
        ...(access && { Authorization: "Bearer " + access }),
      },
      body: JSON.stringify({ scope, data }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error();
    return response.json();
  }
  return {
    async options() {
      const data = await fixture<{
        methods: Option[];
        min: number;
        max: number;
      }>("options", {});
      return {
        ...data,
        methods: data.methods.filter(
          (x) =>
            ["MTN", "ORANGE", "CARD"].includes(x.method) &&
            (x.provider === "CamPay" ||
              (x.method === "CARD" && x.provider === "Stripe")),
        ),
      };
    },
    async quote(gift: Gift) {
      const q = await fixture<Quote>("quote", gift);
      if (
        q.amount !== gift.amount ||
        q.provider !== gift.provider ||
        q.method !== gift.method
      )
        throw Error();
      return q;
    },
    async start(
      gift: Gift & {
        donor_name: string;
        message: string;
        is_anonymous: boolean;
      },
      key: string,
      quote: Quote,
    ) {
      const a = await fixture<Attempt>("start", { gift, key, quote });
      if (!a.receipt || a.provider !== gift.provider) throw Error();
      return {
        receipt: a.receipt,
        link: a.link,
        resume: a.resume,
        prompt: a.prompt,
      };
    },
    async status({ key, receipt }: Attempt) {
      if (!key && !receipt) throw Error();
      const data = await fixture<{ status: string; retry?: boolean }>(
        "status",
        { key, receipt },
      );
      return {
        status:
          data.status === "success"
            ? "success"
            : data.status === "failed"
              ? "failed"
              : "pending",
        retry: data.retry === true,
      };
    },
    claim: (resume: string, access: string) =>
      fixture("claim", { resume }, access),
  };
}
