import { StatusPill } from "@/components/ui";

export default function WebsiteLeadsPage() {
  return (
    <div className="flex flex-col gap-5 max-w-4xl w-full">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-2xl font-semibold tracking-[-0.015em] text-text-primary">
          Leads
        </h1>
        <p className="m-0 text-sm text-text-secondary">
          Enquiries from the frixellabs.com website contact page.
        </p>
      </div>

      <section className="card p-7 flex flex-col gap-4 bg-surface-0 border border-border-card rounded-[10px]">
        <StatusPill variant="mute" label="Not collecting yet" />

        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-lg font-semibold text-text-primary">
            No leads are stored yet.
          </h2>
          <p className="m-0 text-[13.5px] text-text-secondary leading-relaxed max-w-2xl">
            The contact page opens an email draft in the visitor&apos;s mail app and saves nothing, so there is nothing to show here. This inbox goes live when the website module stores enquiries.
          </p>
        </div>

        <ol className="m-0 p-0 list-none flex flex-col gap-2.5 pt-2 text-sm text-text-primary">
          <li className="flex items-center gap-3">
            <span className="w-6 h-6 rounded-md bg-surface-1 border border-border flex items-center justify-center font-mono text-xs font-medium text-text-secondary shrink-0">
              1
            </span>
            <span>Store contact submissions in the API (website module, rate-limited)</span>
          </li>
          <li className="flex items-center gap-3">
            <span className="w-6 h-6 rounded-md bg-surface-1 border border-border flex items-center justify-center font-mono text-xs font-medium text-text-secondary shrink-0">
              2
            </span>
            <span>Notify on a new lead through Resend</span>
          </li>
          <li className="flex items-center gap-3">
            <span className="w-6 h-6 rounded-md bg-surface-1 border border-border flex items-center justify-center font-mono text-xs font-medium text-text-secondary shrink-0">
              3
            </span>
            <span>Turn on this inbox: New · Contacted · Qualified · Closed, with notes</span>
          </li>
        </ol>
      </section>
    </div>
  );
}

