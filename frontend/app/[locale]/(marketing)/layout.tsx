import "@/components/public-ui/public.css";
import "@/components/public-ui/pages.css";
import "@/components/public-ui/giving.css";
import Footer from "@/components/shared/Footer";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col min-h-screen">
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
