import { AcademyFooter } from "@/components/academy/academy-footer";
import { AcademyHeader } from "@/components/academy/academy-header";

/** Academy public pages: Academy header + footer. The learner area has its own compact layout. */
export default function AcademyMarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AcademyHeader />
      {children}
      <AcademyFooter />
    </>
  );
}
