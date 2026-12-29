import { useEffect, useRef } from "react";
import { useCurrentLocale } from "@/locales/client";

export default function Impact({
  value,
  pending,
  failed,
  unavailable,
}: {
  value?: number | string;
  pending: boolean;
  failed: boolean;
  unavailable: string;
}) {
  const locale = useCurrentLocale();
  const ref = useRef<HTMLSpanElement>(null);
  const amount = Number(value);
  const valid =
    !failed &&
    value != null &&
    String(value).trim() !== "" &&
    Number.isFinite(amount);
  useEffect(() => {
    const el = ref.current;
    if (!el || !valid || pending || !amount) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const format = new Intl.NumberFormat(locale);
    const start = performance.now();
    let frame: number;
    function tick(now: number) {
      const fraction = motion.matches
        ? 1
        : Math.min(1, Math.max(0, (now - start) / 950));
      if (el)
        el.textContent = format.format(
          fraction === 1
            ? amount
            : Math.round(amount * (1 - (1 - fraction) ** 3)),
        );
      if (fraction < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [amount, valid, pending, locale]);
  if (pending || !valid)
    return <strong role="status">{pending ? "…" : unavailable}</strong>;
  const formatted = amount.toLocaleString(locale);
  return (
    <b>
      <span className="sr-only">{formatted}</span>
      <span aria-hidden ref={ref}>
        {formatted}
      </span>
    </b>
  );
}
