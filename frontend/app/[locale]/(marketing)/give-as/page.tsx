"use client";

import Navbar from "@/components/shared/Navbar";
import "@/components/public-ui/public.css";
import Image from "next/image";
import Link from "next/link";
import { giveAsCommunities } from "@/lib/give-as-communities";
import { useI18n } from "@/locales/client";

export default function GiveAsPage() {
  const t = useI18n();

  return (
    <div className="jf directory">
      <Navbar publicUI />
      <section className="frame block-space">
        <header>
          <h1>{t("giveAs.title")}</h1>
          <p>{t("giveAs.intro")}</p>
        </header>
        <div className="groups">
          {giveAsCommunities.map((c) => (
            <Link key={c.slug} href={`/give-as/${c.slug}`}>
              <Image
                src={c.cover.small}
                alt=""
                sizes="(max-width:600px) 100vw, (max-width:960px) 50vw, 380px"
              />
              <div>
                <Image src={c.icon} width={62} height={62} alt="" />
                <h2>{t(c.nameKey)}</h2>
                <p>{t(c.descriptionKey)}</p>
              </div>
              <span>
                {t("giveAs.giveNow")}{" "}
                <Image
                  src="/icons/give-as/arrow-right.svg"
                  alt=""
                  width={20}
                  height={20}
                />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
