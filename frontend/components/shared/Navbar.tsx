"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import { Menu, X } from "lucide-react";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { useI18n } from "@/locales/client";
import { HugeiconsIcon } from "@hugeicons/react";
import { WhatsappIcon, ArrowDown01Icon } from "@hugeicons/core-free-icons";

const roleDashboardMap: Record<string, string> = {
  DONOR: "/dashboard/donor",
  SYSTEM_ADMIN: "/dashboard/system-admin",
  HOSPITAL_ADMIN: "/dashboard/hospital-admin",
  RECEPTIONIST: "/dashboard/receptionist",
  SOCIAL_WORKER: "/dashboard/social-worker",
};

export default function Navbar({
  transparent = false,
  alwaysShowDonate = false,
}: {
  transparent?: boolean;
  alwaysShowDonate?: boolean;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [mobileAboutOpen, setMobileAboutOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, status } = useSession();
  const t = useI18n();

  const localeMatch = pathname.match(/^\/(en|fr)/);
  const locale = localeMatch ? localeMatch[1] : "en";
  const activePath = pathname.replace(/^\/(en|fr)\/?/, "/") || "/";

  const navLinks = [
    { label: t("nav.home"), href: "/" },
    // { label: t("nav.howItWorks"), href: "/#make-an-impact" },
    { label: t("nav.about"), href: "/about" },
    { label: t("nav.getSupport"), href: "/get-support" },
    { label: t("nav.resources"), href: "/resources" },
    { label: t("nav.newsroom"), href: "/newsroom" },
    { label: t("nav.explore"), href: "/explore" },
  ];

  const aboutSections = [
    { label: t("nav.aboutMenu1"), href: "/about#our-story" },
    { label: t("nav.aboutMenu2"), href: "/about#why-joyfund-matters" },
    { label: t("nav.aboutMenu3"), href: "/about#why-we-evolved" },
    { label: t("nav.aboutMenu4"), href: "/about#our-philosophy" },
    { label: t("nav.aboutMenu5"), href: "/about#our-approach" },
    { label: t("nav.aboutMenu6"), href: "/about#who-we-are" },
    { label: t("nav.aboutVision"), href: "/about#our-vision" },
  ];

  const localHref = (href: string) => "/" + locale + (href === "/" ? "" : href);
  const individualDonateHref = localHref("/donate");
  const showDonate = alwaysShowDonate || activePath === "/";

  const isActiveLink = (href: string) => {
    const target = href.split("#")[0];
    return activePath === target;
  };

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handler);
    return () => window.removeEventListener("scroll", handler);
  }, []);

  const isLoggedIn = status === "authenticated" && !isSigningOut;
  const useDark = transparent && !scrolled && !mobileOpen;
  const userRole = session?.role || session?.user?.role || "";
  const dashboardHref = roleDashboardMap[userRole] || "/dashboard";

  const handleSignOut = async () => {
    setIsSigningOut(true);
    setMobileOpen(false);

    try {
      queryClient.clear();
      await signOut({ redirect: false });
      router.replace(localHref("/"));
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleLogoClick = () => {
    if (typeof window !== "undefined") {
      window.location.href = localHref("/");
    }
  };

  return (
    <nav
      aria-label={locale === "fr" ? "Navigation principale" : "Main navigation"}
      onKeyDown={(event) => { if (event.key === "Escape") { setAboutOpen(false); setMobileOpen(false); } }}
      className={`jf-site-nav ${
        useDark
          ? "absolute top-0 left-0"
          : "jf-nav-solid fixed top-0 left-0 bg-white/95 backdrop-blur-sm border-b border-gray-100 shadow-sm"
      } w-full z-50 px-6 md:px-12 py-4 transition-all duration-300`}
    >
      <div className="jf-nav-inner max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Logo */}
        <button
          onClick={handleLogoClick}
          className={`flex items-center gap-1 md:gap-2 font-black text-xs sm:text-sm md:text-lg lg:text-xl tracking-tight shrink-0 ${useDark ? "text-white" : "text-[#1A1A2E]"}`}
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 md:w-12 md:h-12 rounded-lg md:rounded-xl overflow-hidden shrink-0">
            <Image
              src="/assets/joyfund-logo-half-removebg-preview.webp"
              alt="JoyFund logo"
              width={32}
              height={32}
              loading="eager"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="text-lg md:text-xl">
            <span className="text-[#80B034]">Joy</span>
            <span className="text-[#3D77B9]">Fund</span>
          </div>
        </button>

        {/* Desktop links */}
        <div className="jf-nav-links hidden xl:flex flex-1 justify-center items-center gap-5 min-w-0">
          {navLinks.map((link) =>
            link.href === "/about" ? (
              <div
                key={link.href}
                className="relative"
                onMouseEnter={() => setAboutOpen(true)}
                onMouseLeave={() => setAboutOpen(false)}
              >
                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/${locale}/about`}
                    aria-current={isActiveLink(link.href) ? "page" : undefined}
                    onClick={() => setAboutOpen(false)}
                    className={`text-sm font-medium whitespace-nowrap transition-colors ${
                      useDark ? "text-white/85 hover:text-white" : "text-gray-600 hover:text-[#3D77B9]"
                    } ${
                      isActiveLink(link.href) ? "font-semibold" : ""
                    }`}
                  >
                    {t("nav.about")}
                  </Link>
                  <button
                    type="button"
                    aria-label={t("nav.aboutDropdown")}
                    aria-haspopup="true"
                    aria-expanded={aboutOpen}
                    onClick={() => setAboutOpen((v) => !v)}
                    className={`p-0.5 rounded transition-colors ${
                      useDark ? "text-white/85 hover:text-white" : "text-gray-600 hover:text-[#3D77B9]"
                    }`}
                  >
                    <HugeiconsIcon
                      icon={ArrowDown01Icon}
                      size={14}
                      className={`transition-transform duration-200 ${
                        aboutOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>

                {/* Dropdown panel */}
                <div
                  className={`absolute left-1/2 -translate-x-1/2 top-full pt-3 ${
                    aboutOpen ? "visible opacity-100" : "invisible opacity-0"
                  } transition-all duration-200`}
                >
                  <div className="bg-white rounded-2xl shadow-xl border border-gray-100 py-3 w-80 text-left">
                    {aboutSections.map((section) => (
                      <Link
                        key={section.href}
                        href={localHref(section.href)}
                        onClick={() => setAboutOpen(false)}
                        className="block px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-[#F3F9F9] hover:text-[#0B7B63] transition-colors"
                      >
                        {section.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <Link
                key={link.href}
                href={localHref(link.href)}
                aria-current={isActiveLink(link.href) ? "page" : undefined}
                className={`text-sm font-medium transition-colors whitespace-nowrap ${
                  useDark
                    ? "text-white/85 hover:text-white"
                    : "text-gray-600 hover:text-[#3D77B9]"
                } ${
                  isActiveLink(link.href) ? "font-semibold" : ""
                }`}
              >
                {link.label}
              </Link>
            ),
          )}
        </div>

        {/* Desktop actions */}
        <div className="jf-nav-actions hidden xl:flex items-center gap-2 lg:gap-3 shrink-0">
          {isLoggedIn ? (
            <>
              {userRole && (
                <Link
                  href={localHref(dashboardHref)}
                  className="bg-[#3D77B9] hover:bg-[#1530c4] text-white text-xs lg:text-sm font-semibold px-3 lg:px-5 py-2 lg:py-2.5 rounded-full transition-all shadow-md hover:shadow-lg whitespace-nowrap"
                >
                  {t("nav.dashboard")}
                </Link>
              )}
              <button
                onClick={handleSignOut}
                className={`text-xs lg:text-sm font-medium transition-colors px-2 lg:px-3 py-2 ${
                  useDark
                    ? "text-white/85 hover:text-white"
                    : "text-gray-600 hover:text-[#3D77B9]"
                }`}
              >
                {t("nav.signOut")}
              </button>
            </>
          ) : (
            <>
              <Link
                href={localHref("/login")}
                className={`text-xs lg:text-sm font-medium transition-colors px-2 lg:px-3 py-2 ${
                  useDark
                    ? "text-white/85 hover:text-white"
                    : "text-gray-600 hover:text-[#3D77B9]"
                }`}
              >
                {t("nav.signIn")}
              </Link>
              <Link
                href={localHref("/dashboard/donor/campaigns/create")}
                className="bg-[#3D77B9] hover:bg-[#1530c4] text-white text-xs lg:text-sm font-semibold px-3 lg:px-5 py-2 lg:py-2.5 rounded-full transition-all shadow-md hover:shadow-lg whitespace-nowrap"
              >
                {t("nav.startCampaign")}
              </Link>
            </>
          )}

          <a
            href="https://wa.me/237681065173?text=Hi%2C%20I%20am%20from%20the%20joyfund%20app%2C%20I%20have%20an%20issue"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("nav.talkWithUs")}
            className="group relative hidden md:flex items-center bg-[#25D366] hover:bg-[#1fb855] text-white rounded-full transition-all shadow-md hover:shadow-lg"
          >
            <span className="flex items-center justify-center w-10 h-10 md:w-9 md:h-9 lg:w-10 lg:h-10 shrink-0">
              <HugeiconsIcon icon={WhatsappIcon} size={18} />
            </span>
            <span className="pointer-events-none absolute right-0 top-full mt-2 rounded-lg bg-[#0B7B63] px-3 py-2 text-xs font-semibold whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              {t("nav.talkWithUs")}
            </span>
          </a>

          <LocaleSwitcher dark={useDark} />
          {showDonate && (
            <Link
              href={individualDonateHref}
              className="hidden xl:inline-flex items-center rounded-full bg-[#0B7B63] px-4 py-2 text-sm font-semibold whitespace-nowrap text-white hover:bg-[#09634f] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {t("nav.donate")}
            </Link>
          )}
        </div>

        {/* Mobile hamburger */}
        <div className="flex xl:hidden items-center gap-2">
          {showDonate && (
            <Link
              href={individualDonateHref}
              className="inline-flex items-center rounded-full bg-[#0B7B63] px-3 py-2 text-xs font-semibold whitespace-nowrap text-white hover:bg-[#09634f] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {t("nav.donate")}
            </Link>
          )}
          <LocaleSwitcher dark={useDark} />

          <button
            className={`jf-nav-toggle xl:hidden ${useDark ? "text-white" : "text-[#1A1A2E]"}`}
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-expanded={mobileOpen}
            aria-controls={mobileOpen ? "jf-mobile-navigation" : undefined}
            aria-label={mobileOpen ? t("nav.menuClose") : t("nav.menuOpen")}
          >
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div id="jf-mobile-navigation" className="jf-nav-mobile xl:hidden absolute top-full left-0 w-full bg-white shadow-lg py-6 px-6 flex flex-col gap-4 border-t border-gray-100">
          {navLinks.map((link) =>
            link.href === "/about" ? (
              <div key={link.href}>
                <div className="flex items-center justify-between w-full">
                  <Link
                    href={`/${locale}/about`}
                    onClick={() => setMobileOpen(false)}
                    className={`font-medium transition-colors ${
                      isActiveLink(link.href)
                        ? "font-semibold text-[#3D77B9]"
                        : "text-gray-700 hover:text-[#3D77B9]"
                    }`}
                  >
                    {t("nav.aboutDropdown")}
                  </Link>
                  <button
                    type="button"
                    aria-expanded={mobileAboutOpen}
                    aria-label={t("nav.aboutDropdown")}
                    onClick={() => setMobileAboutOpen((v) => !v)}
                    className="p-1 text-gray-600"
                  >
                    <HugeiconsIcon
                      icon={ArrowDown01Icon}
                      size={16}
                      className={`transition-transform duration-200 ${
                        mobileAboutOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>
                {mobileAboutOpen && (
                  <div className="mt-3 pl-4 flex flex-col gap-1 border-l-2 border-gray-100">
                    {aboutSections.map((section) => (
                      <Link
                        key={section.href}
                        href={localHref(section.href)}
                        onClick={() => setMobileOpen(false)}
                        className="block text-sm text-gray-600 hover:text-[#0B7B63] py-1.5 transition-colors"
                      >
                        {section.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <Link
                key={link.href}
                href={localHref(link.href)}
                onClick={() => setMobileOpen(false)}
                className={`font-medium transition-colors ${
                  isActiveLink(link.href)
                    ? "font-semibold text-[#3D77B9]"
                    : "text-gray-700 hover:text-[#3D77B9]"
                }`}
              >
                {link.label}
              </Link>
            ),
          )}

          <div className="flex flex-col gap-2 pt-2 border-t border-gray-100">
            {isLoggedIn ? (
              <>
                <Link
                  href={localHref(dashboardHref)}
                  onClick={() => setMobileOpen(false)}
                  className="bg-[#1DB1DB] text-white font-semibold px-5 py-3 rounded-full text-center"
                >
                  {t("nav.dashboard")}
                </Link>
                <button
                  onClick={async () => {
                    setMobileOpen(false);
                    await handleSignOut();
                  }}
                  className="border border-gray-200 text-gray-700 font-semibold px-5 py-3 rounded-full text-center"
                >
                  {t("nav.signOut")}
                </button>
              </>
            ) : (
              <>
                <Link
                  href={localHref("/login")}
                  onClick={() => setMobileOpen(false)}
                  className="border border-gray-200 text-gray-700 font-semibold px-5 py-3 rounded-full text-center"
                >
                  {t("nav.signIn")}
                </Link>
                <Link
                  href={localHref("/register")}
                  onClick={() => setMobileOpen(false)}
                  className="bg-[#1DB1DB] text-white font-semibold px-5 py-3 rounded-full text-center"
                >
                  {t("nav.createAccount")}
                </Link>
              </>
            )}
            <a
              href="https://wa.me/237681065173?text=Hi%2C%20I%20am%20from%20the%20joyfund%20app%2C%20I%20have%20an%20issue"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1fb855] text-white font-semibold px-5 py-3 rounded-full text-center transition-colors"
            >
              <HugeiconsIcon icon={WhatsappIcon} size={16} />
              {t("nav.talkWithUs")}
            </a>
          </div>
        </div>
      )}
    </nav>
  );
}
