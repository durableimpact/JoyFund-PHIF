"use client";

import Image from "next/image";
import { ArrowRight, Heart, HeartCrack, CalendarX2, Stethoscope, Wallet, Baby, TrendingDown, Users, Layers, Gem } from "lucide-react";
import { useI18n, useCurrentLocale } from "@/locales/client";
import type en from "@/locales/en";
import { PublicPage, Container, Section, SectionHeading, SectionNav, EditorialImage, EditorialSplit, ActionLink, CallToAction } from "@/components/public-design/Layout";

type AboutKey = Extract<keyof typeof en, `about.${string}`>;

const partners = [
  { name: "Durable Impact", img: "https://durableimpact.org/assets/durable-impact-logo-removebg-preview.jpg" },
  { name: "Campay", img: "https://campay.net/static/v2/custom_assets/images/images/logo.png" },
  { name: "Partner Hospitals", img: "/assets/images/partner-hosptital-removebg-preview.png" },
];

export default function AboutPage() {
  const t = useI18n();
  const locale = useCurrentLocale();
  const paragraphs = (...keys: AboutKey[]) => keys.map((key) => <p key={key}>{t(key)}</p>);
  const navigation = [
    { id: "our-story", title: t("nav.aboutMenu1") },
    { id: "why-joyfund-matters", title: t("nav.aboutMenu2") },
    { id: "why-we-evolved", title: t("nav.aboutMenu3") },
    { id: "our-philosophy", title: t("nav.aboutMenu4") },
    { id: "our-approach", title: t("nav.aboutMenu5") },
    { id: "who-we-are", title: t("nav.aboutMenu6") },
    { id: "our-vision", title: t("nav.aboutVision") },
  ];
  const maternalStats = [
    { Icon: HeartCrack, value: t("about.stat1Value"), label: t("about.stat1Label"), source: t("about.statSourceRmncah") },
    { Icon: CalendarX2, value: t("about.stat2Value"), label: t("about.stat2Label"), source: t("about.statSourceRmncah") },
    { Icon: Stethoscope, value: t("about.stat3Value"), label: t("about.stat3Label"), source: t("about.statSourceRmncah") },
    { Icon: Wallet, value: t("about.stat4Value"), label: t("about.stat4Label"), source: t("about.statSourceNha") },
  ];
  const newbornStats = [
    { Icon: Baby, value: t("about.stat5Value"), label: t("about.stat5Label") },
    { Icon: TrendingDown, value: t("about.stat6Value"), label: t("about.stat6Label") },
  ];
  const evolution = [
    { then: t("about.evolvedThen1"), now: t("about.evolvedNow1") },
    { then: t("about.evolvedThen2"), now: t("about.evolvedNow2") },
    { then: t("about.evolvedThen3"), now: t("about.evolvedNow3") },
    { then: t("about.evolvedThen4"), now: t("about.evolvedNow4") },
  ];
  const principles = [
    { Icon: Users, title: t("about.shift1Title"), desc: t("about.shift1Desc") },
    { Icon: Layers, title: t("about.shift2Title"), desc: t("about.shift2Desc") },
    { Icon: Gem, title: t("about.shift3Title"), desc: t("about.shift3Desc") },
  ];
  const approaches = [
    { title: t("about.approach1Title"), desc: t("about.approach1Desc") },
    { title: t("about.approach2Title"), desc: t("about.approach2Desc") },
    { title: t("about.approach3Title"), desc: t("about.approach3Desc") },
    { title: t("about.approach4Title"), desc: t("about.approach4Desc") },
    { title: t("about.approach5Title"), desc: t("about.approach5Desc") },
    { title: t("about.approach6Title"), desc: t("about.approach6Desc") },
  ];

  return (
    <PublicPage className="jf-about-page">
      <section className="jf-about-intro jf-tone-warm">
        <Container className="jf-about-intro-grid">
          <div>
            <p className="jf-eyebrow"><span className="jf-eyebrow-dot" />{t("about.heroKicker")}</p>
            <h1>{t("about.heroTitleLine1")} <span>{t("about.heroTitleLine2")}</span></h1>
            <p className="jf-lead">{t("about.heroDesc")}</p>
            <div className="jf-byline">
              <Image src="https://durableimpact.org/assets/durable-impact-logo-removebg-preview.jpg" alt="Durable Impact" width={40} height={40} />
              <p>{t("about.heroTagline")}</p>
            </div>
          </div>
          <EditorialImage src="/assets/images/about-us-joyfund-image.jpeg" alt="JoyFund team - local giving organised for maternal and newborn health" className="jf-about-hero-photo" priority />
        </Container>
      </section>
      <SectionNav links={navigation} label={locale === "fr" ? "Sections À propos" : "About sections"} />

      <Section id="our-story">
        <SectionHeading eyebrow={t("about.storyKicker")} title={t("about.storyTitle")} />
        <EditorialSplit image={<EditorialImage src="/assets/images/about-us-our-story-pic.jpg" alt="JoyFund founder presenting the JoyFund initiative" />}>
          <p className="jf-strong-lead">{t("about.storyLead")}</p>
          {paragraphs("about.storyP1", "about.storyP2", "about.storyP3", "about.storyP4")}
        </EditorialSplit>
        <div className="jf-prose jf-reading">
          <blockquote className="jf-pullquote"><p>{t("about.storyQuoteLead")}</p><strong>“{t("about.storyQuote")}”</strong></blockquote>
          {paragraphs("about.storyP5", "about.storyP6", "about.storyP7", "about.storyP8")}
        </div>
      </Section>

      <Section id="why-joyfund-matters" tone="soft">
        <div className="jf-why-matters-intro">
          <div>
            <SectionHeading eyebrow={t("about.mattersKicker")} title={t("about.mattersTitle")} description={t("about.mattersLead")} />
            <p className="jf-lead">{t("about.mattersBody")}</p>
          </div>
          <Image src="/assets/images/about-why-joyfund-matters.png" width={1264} height={842} sizes="(max-width: 767px) 80vw, 40vw" alt="" />
        </div>
        <h3 className="jf-subheading">{t("about.mattersNumbersTitle")}</h3>
        <dl className="jf-maternal-metrics">
          {maternalStats.map(({ Icon, value, label, source }) => (
            <div key={label}><dt><Icon size={26} aria-hidden />{label}</dt><dd>{value}</dd><dd className="jf-metric-source">{source}</dd></div>
          ))}
        </dl>
        <div className="jf-newborn-band">
          <h3>{t("about.newbornTitle")}</h3>
          <dl>
            {newbornStats.map(({ Icon, value, label }) => <div key={label}><dt><Icon size={25} aria-hidden />{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </div>
        <div className="jf-prose jf-reading">
          <p className="jf-strong-lead">{t("about.mattersClosingLead")}</p>
          {paragraphs("about.mattersClosingText")}
        </div>
      </Section>

      <Section id="why-we-evolved">
        <SectionHeading eyebrow={t("about.evolvedKicker")} title={t("about.evolvedTitle")} />
        <EditorialSplit reverse image={<EditorialImage src="/assets/images/why-we-evolved-pic.jpg" alt="Your Joy Saves Lives - JoyFund community moment" />}>
          {paragraphs("about.evolvedP1")}
          <p className="jf-strong-lead">{t("about.evolvedP1End")}</p>
          {paragraphs("about.evolvedP2")}
          <blockquote className="jf-pullquote"><strong>{t("about.evolvedHighlight")}</strong></blockquote>
        </EditorialSplit>
        <div className="jf-prose jf-reading">
          {paragraphs("about.evolvedP3", "about.evolvedP4", "about.evolvedP5")}
          <p className="jf-strong-lead">{t("about.evolvedP5End")}</p>
        </div>
        <div id="how-joyfund-is-evolving" className="jf-evolution">
          <h3 className="jf-subheading">{t("about.evolvedHead")}</h3>
          <div className="jf-comparison">
            <div><h4>{t("about.thenLabel")}</h4><ul>{evolution.map((item) => <li key={item.then}>{item.then}</li>)}</ul></div>
            <div><h4>{t("about.nowLabel")}</h4><ul>{evolution.map((item) => <li key={item.now}>{item.now}</li>)}</ul></div>
          </div>
          <div className="jf-prose jf-reading">
            <p className="jf-strong-lead">{t("about.evolvedPrinciple")}</p>
            {paragraphs("about.evolvedClosing")}
            <ActionLink href="/resources" variant="secondary">{t("about.evolvedReadMore")} <ArrowRight size={18} aria-hidden /></ActionLink>
          </div>
        </div>
      </Section>

      <Section id="our-philosophy" tone="warm">
        <SectionHeading eyebrow={t("about.philosophyKicker")} title={t("about.philosophyTitle")} />
        <div className="jf-prose jf-reading jf-reading-start">
          {paragraphs("about.philosophyP1", "about.philosophyP2", "about.philosophyP3")}
          <blockquote className="jf-pullquote"><strong>{t("about.philosophyQuote")}</strong></blockquote>
          {paragraphs("about.philosophyP4", "about.philosophyP5", "about.philosophyP6")}
          <h3>{t("about.evidenceKicker")}</h3>
          {paragraphs("about.evidenceP1", "about.evidenceP2")}
        </div>
        <EditorialImage src="/assets/images/joyfund-philosophy.jpeg" alt="JoyFund Health Financing Model - local philanthropy within a shared health-financing ecosystem" className="jf-diagram" />
        <div className="jf-prose jf-reading">
          <blockquote className="jf-pullquote"><strong>“{t("about.evidenceQuestion")}”</strong><p>{t("about.evidenceP3")}</p></blockquote>
          <h3>{t("about.shiftKicker")}</h3>
          {paragraphs("about.shiftIntro")}
        </div>
        <ul className="jf-feature-list jf-principles">
          {principles.map(({ Icon, title, desc }) => <li key={title}><span className="jf-feature-icon"><Icon size={26} aria-hidden /></span><div><h4>{title}</h4><p>{desc}</p></div></li>)}
        </ul>
        <EditorialImage src="/assets/images/joyfund-philosophy-1.jpeg" alt="Three #ShiftThePower principles that shape JoyFund" className="jf-diagram" />
        <div className="jf-prose jf-reading">
          <blockquote className="jf-pullquote"><strong>{t("about.shiftClosing1")}<br />{t("about.shiftClosing2")}<br />{t("about.shiftClosing3")}</strong></blockquote>
          {paragraphs("about.shiftTranslate")}
          <h3>{t("about.financingKicker")}</h3>
          {paragraphs("about.financingP1", "about.financingP2")}
          <div className="jf-responsibility"><h3>{t("about.responsibilityTitle")}</h3>{paragraphs("about.responsibilityP1", "about.responsibilityP2")}</div>
          <h3>{t("about.researchKicker")}</h3>
          {paragraphs("about.researchP1")}
          <p className="jf-strong-lead">{t("about.researchClosing")}</p>
        </div>
      </Section>

      <Section id="our-approach">
        <SectionHeading eyebrow={t("about.approachKicker")} title={t("about.approachTitle")} description={t("about.approachLead")} />
        <div className="jf-prose jf-reading jf-reading-start">
          <h3>{t("about.approachIntroTitle")}</h3>
          {paragraphs("about.approachIntroP1", "about.approachIntroP2", "about.approachIntroP3")}
        </div>
        <ol className="jf-process-grid jf-approaches">
          {approaches.map(({ title, desc }, i) => <li key={title}><span className="jf-sequence-number" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span><div><h3>{title}</h3><p>{desc}</p></div></li>)}
        </ol>
        <div className="jf-prose jf-reading">
          <h3>{t("about.cycleTitle")}</h3>
          {paragraphs("about.cycleIntro")}
        </div>
        <EditorialImage src="/assets/images/our-approach-pic.jpeg" alt="The JoyFund Cycle - from celebration to care and back to community" className="jf-diagram jf-cycle-image" />
        <div className="jf-prose jf-reading">
          <blockquote className="jf-pullquote"><strong>{t("about.cycleLogic")}</strong></blockquote>
          <h3>{t("about.cycleDifferentTitle")}</h3>
          {paragraphs("about.cycleDifferentP1", "about.cycleDifferentP2")}
        </div>
      </Section>

      <Section id="who-we-are" tone="soft">
        <SectionHeading eyebrow={t("about.whoKicker")} title={t("about.whoTitle")} />
        <div className="jf-prose jf-reading jf-reading-start">
          {paragraphs("about.whoP1", "about.whoP2", "about.whoP3")}
          <div className="jf-built-by">
            <div className="jf-byline"><Image src="https://durableimpact.org/assets/durable-impact-logo-removebg-preview.jpg" alt="Durable Impact" width={48} height={48} /><h3>{t("about.builtByTitle")}</h3></div>
            {paragraphs("about.builtByP1", "about.builtByP2", "about.builtByP3")}
          </div>
        </div>
        <div id="our-vision" className="jf-vision">
          <p className="jf-eyebrow">{t("about.visionLabel")}</p>
          <h2>{t("about.visionTitle")}</h2>
          <div className="jf-prose">{paragraphs("about.visionText")}<p className="jf-strong-lead">{t("about.visionAmbition")}</p></div>
        </div>
      </Section>

      <Section className="jf-partner-section">
        <SectionHeading title={t("about.ourPartners")} />
        <ul className="jf-partner-strip">
          {partners.map((partner) => <li key={partner.name}><Image src={partner.img} alt={partner.name} width={128} height={64} /><span>{partner.name}</span></li>)}
        </ul>
      </Section>

      <Section tone="warm" className="jf-about-actions">
        <div className="jf-about-action-grid">
          <article><EditorialImage src="/assets/images/hero-img_-removebg-preview.png" alt="Community members supporting maternal and newborn care through JoyFund" /><div><h3>{t("about.discoverTitle1")} {t("about.discoverTitle2")}</h3><ActionLink href="/explore" variant="secondary">{t("about.discoverButton")} <ArrowRight size={17} aria-hidden /></ActionLink></div></article>
          <article><EditorialImage src="https://images.unsplash.com/photo-1584515933487-779824d29309?w=1200&auto=format&fit=crop" alt="A celebration turned into support for a mother and newborn" /><div><h3>{t("about.createTitle1")} {t("about.createTitle2")}</h3><ActionLink href="/dashboard/donor/campaigns/create">{t("about.createButton")} <Heart size={17} aria-hidden /></ActionLink></div></article>
        </div>
      </Section>
      <Section className="jf-final-section">
        <CallToAction title={t("cta.title")} description={t("cta.subtitle")}>
          <ActionLink href="/dashboard/donor/campaigns/create" variant="light">{t("cta.button")} <Heart size={18} aria-hidden /></ActionLink>
        </CallToAction>
      </Section>
    </PublicPage>
  );
}
