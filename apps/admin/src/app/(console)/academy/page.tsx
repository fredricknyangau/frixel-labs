import { StatusPill } from "@/components/ui";

export default function AcademyOverviewPage() {
  return (
    <div className="flex flex-col gap-6 max-w-6xl w-full mx-auto">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-3">
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-text-primary">
            Academy Overview
          </h1>
          <StatusPill status="pilot">Pilot</StatusPill>
        </div>
        <p className="m-0 text-sm text-text-secondary">
          Invite-only developer academy: learner cohorts, applications, and capstone progress.
        </p>
      </div>

      <div className="card p-6 bg-surface-0 border border-border-card rounded-[10px]">
        <h2 className="text-base font-semibold text-text-primary mb-2">Onboarding & Progress</h2>
        <p className="text-sm text-text-secondary">
          Academy metrics and conversion funnel will populate from /admin/academy/funnel.
        </p>
      </div>
    </div>
  );
}

