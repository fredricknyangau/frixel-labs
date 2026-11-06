import { Reveal } from "@/components/shared/motion/reveal";

/** Numbered eyebrow + display heading + optional lead, used by homepage sections. */
export function SectionHeader({
  id,
  index,
  label,
  title,
  serif,
  body,
}: {
  id: string;
  index: string;
  label: string;
  title: string;
  serif?: string;
  body?: string;
}) {
  return (
    <div className="grid gap-6 border-b border-border/60 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12 lg:px-10 lg:py-24">
      <p className="eyebrow lg:col-span-3">
        <span className="text-accent">{index}</span> · {label}
      </p>
      <Reveal className="lg:col-span-9">
        <h2 id={id} className="max-w-3xl text-h2 font-medium text-balance">
          {title}{" "}
          {serif && <span className="font-serif font-normal italic tracking-[-0.01em]">{serif}</span>}
        </h2>
        {body && <p className="mt-6 max-w-xl text-lead text-text-secondary text-pretty">{body}</p>}
      </Reveal>
    </div>
  );
}
