import type { ReactNode } from "react";
import { Highlight, NotebookPanel } from "@/components/notebook";

/** Academy-branded notebook layout for /login and /invite/[token]: a ruled page beside the form. */
export function AuthShell({ eyebrow, title, intro, notes, children }: { eyebrow: string; title: ReactNode; intro: string; notes?: string[]; children: ReactNode }) {
  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto grid w-full max-w-6xl flex-1 content-start gap-8 py-10 focus:outline-none md:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-14">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-4 max-w-xl text-h2 font-medium text-balance">{title}</h1>
        <p className="mt-5 max-w-md text-lead text-text-secondary text-pretty">{intro}</p>
        {notes && (
          <ul className="mt-6 max-w-md space-y-2 text-sm text-text-secondary">
            {notes.map((n) => <li key={n} className="flex gap-3"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />{n}</li>)}
          </ul>
        )}
      </div>
      <NotebookPanel variant="ruled" className="self-start p-5 pl-12 sm:p-8 sm:pl-14">{children}</NotebookPanel>
    </main>
  );
}
export { Highlight };
