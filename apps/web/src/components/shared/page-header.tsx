import type { ReactNode } from "react";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/shared/motion/reveal";

/** Page title block for the inner routes. Server component; matches the homepage section headers. */
export function PageHeader({
  eyebrow,
  title,
  serif,
  body,
  children,
}: {
  eyebrow: string;
  title: string;
  serif?: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <header className="border-b border-border/60">
      <Container ruled>
        <div className="px-4 py-14 sm:px-6 md:py-20 lg:px-10 lg:py-24">
          <p className="eyebrow">{eyebrow}</p>
          <Reveal onPageLoad>
            <h1 className="mt-6 max-w-3xl text-h2 font-medium text-balance">
              {title}
              {serif && (
                <>
                  {" "}
                  <span className="font-serif font-normal italic tracking-[-0.01em]">{serif}</span>
                </>
              )}
            </h1>
            {body && <p className="mt-6 max-w-2xl text-lead text-text-secondary text-pretty">{body}</p>}
            {children}
          </Reveal>
        </div>
      </Container>
    </header>
  );
}

/** A titled block inside a ruled page section. */
export function Block({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24 grid gap-6 border-b border-border/60 px-4 py-10 last:border-b-0 sm:px-6 md:py-14 lg:grid-cols-12 lg:px-10">
      <h2 className="text-h3 font-medium text-balance lg:col-span-4">{title}</h2>
      <div className="space-y-4 text-base leading-relaxed text-text-secondary text-pretty lg:col-span-8">{children}</div>
    </div>
  );
}

export function BulletList({ items, label }: { items: readonly string[]; label?: string }) {
  return (
    <ul aria-label={label} className="space-y-2">
      {items.map((t) => (
        <li key={t} className="flex gap-3">
          <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}
