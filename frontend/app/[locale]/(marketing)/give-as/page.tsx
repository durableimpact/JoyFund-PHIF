"use client";

import Navbar from "@/components/shared/Navbar";
import CommunityGrid from "@/components/give-as/CommunityGrid";
import { useI18n } from "@/locales/client";

export default function GiveAsPage() {
  const t = useI18n();

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <Navbar />
      <main className="px-4 pb-16 pt-28">
        <section className="mx-auto max-w-7xl">
          <div className="jf-listing-header mb-8">
            <h1 className="text-3xl font-black text-[#1A1A2E] sm:text-4xl">
              {t("giveAs.title")}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-gray-600">
              {t("giveAs.intro")}
            </p>
          </div>
          <CommunityGrid />
        </section>
      </main>
    </div>
  );
}
