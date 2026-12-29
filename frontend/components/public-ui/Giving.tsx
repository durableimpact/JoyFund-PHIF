import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function GivingLink({ children, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props} className="giving-link">{children}</Link>;
}

export function ChoiceGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="giving-options">
      <legend>{label}</legend>
      <div className="giving-choices">{children}</div>
    </fieldset>
  );
}
