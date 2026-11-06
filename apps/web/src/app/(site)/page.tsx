import { Hero } from "@/features/home/components/hero";
import { Pillars } from "@/features/home/components/pillars";
import { Loop } from "@/features/home/components/loop";
import { Engineering } from "@/features/home/components/engineering";
import { Decisions } from "@/features/home/components/decisions";
import { Engagements } from "@/features/home/components/engagements";
import { Problems } from "@/features/home/components/problems";
import { Systems } from "@/features/home/components/systems";
import { Writing } from "@/features/home/components/writing";
import { Faq } from "@/features/home/components/faq";
import { Academy } from "@/features/home/components/academy";
import { Cta } from "@/features/home/components/cta";

export default function HomePage() {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <Hero />
      <Pillars />
      <Loop />
      <Problems />
      <Engineering />
      <Decisions />
      <Systems />
      <Academy />
      <Engagements />
      <Writing />
      <Faq />
      <Cta />
    </main>
  );
}
