import { CircledNumber } from "@/components/notebook";

export type SyllabusModule = { slug: string; title: string; summary: string; lessons: { slug: string; title: string; estimatedMinutes: number; outcomes: string[] }[] };

/** Module -> lesson syllabus. Estimates are labelled as estimates (docs 01 §5). */
export function Syllabus({ modules }: { modules: SyllabusModule[] }) {
  const offsets: number[] = [];
  modules.reduce((acc, m) => { offsets.push(acc); return acc + m.lessons.length; }, 0);
  return (
    <div className="space-y-8">
      {modules.map((m, mi) => (
        <section key={m.slug} aria-label={m.title}>
          <h3 className="text-lg font-medium text-text-primary">{m.title}</h3>
          <p className="text-sm">{m.summary}</p>
          <ol className="mt-3 space-y-4">
            {m.lessons.map((l, li) => {
              const n = offsets[mi]! + li + 1;
              return (
                <li key={l.slug} className="flex gap-3">
                  <CircledNumber n={n} />
                  <div className="min-w-0">
                    <p className="font-medium text-text-primary">{l.title} <span className="font-mono text-xs font-normal text-text-secondary">~{l.estimatedMinutes} min (estimate)</span></p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">{l.outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
