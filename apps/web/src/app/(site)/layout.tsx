import { Navbar, Footer } from "@/components/layout";

/** Marketing shell. The learner app (/learn, /login) uses its own compact layout instead. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      {children}
      <Footer />
    </>
  );
}
