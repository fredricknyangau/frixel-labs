import type { ReactNode } from "react";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/shared/motion/reveal";

/** A landing/marketing section: ruled column, mono eyebrow, h2, optional lead. Reveal is the existing blur-in, used sparingly. */
export function NbSection({ id, eyebrow, title, lead, children, reveal = false }: { id?: string; eyebrow: string; title: ReactNode; lead?: ReactNode; children: ReactNode; reveal?: boolean }) {
  const head = (
    <>
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id ? `${id}-h` : undefined} className="mt-4 max-w-3xl text-h2 font-medium text-balance">{title}</h2>
      {lead && <p className="mt-5 max-w-2xl text-lead text-text-secondary text-pretty">{lead}</p>}
    </>
  );
  return (
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className="scroll-mt-20 border-b border-border/60">
      <Container ruled>
        <div className="px-4 py-14 sm:px-6 md:py-20 lg:px-10">
          {reveal ? <Reveal>{head}</Reveal> : head}
          <div className="mt-10">{children}</div>
        </div>
      </Container>
    </section>
  );
}
