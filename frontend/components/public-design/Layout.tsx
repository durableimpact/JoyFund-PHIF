"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import Navbar from "@/components/shared/Navbar";
import { useCurrentLocale } from "@/locales/client";
import { cn } from "@/lib/utils";

export function PublicPage({ children, className }: { children: ReactNode; className?: string }) {
  const locale = useCurrentLocale();
  return (
    <div className={cn("jf-phase1a", className)}>
      <a className="jf-skip-link" href="#main-content">
        {locale === "fr" ? "Aller au contenu principal" : "Skip to main content"}
      </a>
      <Navbar alwaysShowDonate />
      <main id="main-content" tabIndex={-1}>{children}</main>
    </div>
  );
}

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("jf-container", className)}>{children}</div>;
}

export function Section({ children, id, tone = "plain", className }: {
  children: ReactNode; id?: string; tone?: "plain" | "soft" | "warm" | "dark"; className?: string;
}) {
  return <section id={id} className={cn("jf-section", `jf-tone-${tone}`, className)}><Container>{children}</Container></section>;
}

export function SectionHeading({ title, eyebrow, description, action, className }: {
  title: ReactNode; eyebrow?: ReactNode; description?: ReactNode; action?: ReactNode; className?: string;
}) {
  return (
    <div className={cn("jf-section-heading", className)}>
      <div>
        {eyebrow && <p className="jf-eyebrow">{eyebrow}</p>}
        <h2 className="jf-section-title">{title}</h2>
        {description && <p className="jf-section-description">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function SectionNav({ links, label }: { links: { id: string; title: string }[]; label: string }) {
  return (
    <nav className="jf-section-nav" aria-label={label}>
      <Container>
        <ol>
          {links.map(({ id, title }, index) => (
            <li key={id}><a href={`#${id}`}><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{title}</a></li>
          ))}
        </ol>
      </Container>
    </nav>
  );
}

export function EditorialImage({ src, alt, className, priority = false }: {
  src: string; alt: string; className?: string; priority?: boolean;
}) {
  return (
    <div className={cn("jf-editorial-image", className)}>
      <Image src={src} alt={alt} fill preload={priority} sizes="(max-width: 767px) 92vw, (max-width: 1279px) 48vw, 580px" />
    </div>
  );
}

export function EditorialSplit({ image, children, reverse = false }: { image: ReactNode; children: ReactNode; reverse?: boolean }) {
  return <div className={cn("jf-editorial-split", reverse && "jf-editorial-split-reverse")}>{image}<div className="jf-prose">{children}</div></div>;
}

export function ActionLink({ href, children, variant = "primary", className }: {
  href: string; children: ReactNode; variant?: "primary" | "secondary" | "light" | "outline-light"; className?: string;
}) {
  const locale = useCurrentLocale();
  const localized = href.startsWith("/") && !href.startsWith("//") && !/^\/(en|fr)(\/|$)/.test(href)
    ? `/${locale}${href === "/" ? "" : href}` : href;
  return <Link href={localized} className={cn("jf-action", `jf-action-${variant}`, className)}>{children}</Link>;
}

export function CallToAction({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="jf-callout">
      <div><h2>{title}</h2><p>{description}</p></div>
      <div className="jf-callout-actions">{children}</div>
    </div>
  );
}
