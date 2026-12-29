import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Image from "next/image";
import "@/components/public-ui/public.css";
import "@/components/public-ui/auth.css";
import Navbar from "@/components/shared/Navbar";
import Footer from "@/components/shared/Footer";
import { getSession } from "@/lib/auth-server";

export const metadata: Metadata = {
  openGraph: {
    type: "website",
    siteName: "JoyFund",
  },
};

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  // Only redirect authenticated users who have a VALID session.
  // Sessions with RefreshAccessTokenError must stay on the login page to re-authenticate,
  // otherwise we create an infinite redirect loop with the proxy.
  if (session && !session.error) {
    redirect("/dashboard");
  }

  return (
    <>
      <div className="jf-auth">
        <Navbar publicUI />
        <main className="auth-split">
          <div className="auth-portrait" aria-hidden="true">
            <Image
              src="/assets/images/joyfund-hero-image.jpeg"
              alt=""
              fill
              priority
              sizes="(max-width: 767px) 100vw, 50vw"
            />
            <span>JoyFund</span>
          </div>
          <div className="auth-panel">{children}</div>
        </main>
      </div>
      <Footer />
    </>
  );
}
