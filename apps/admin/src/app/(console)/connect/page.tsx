import { Button, StatusPill } from "@/components/ui";

export default function ConnectOverviewPage() {
  const steps = [
    {
      t: "Store M-Pesa Daraja sandbox credentials",
      d: "Saved encrypted and masked. Rotating them needs step-up.",
    },
    {
      t: "Onboard the first pilot ISP tenant",
      d: "One tenant, one plan, one reseller.",
    },
    {
      t: "Connect the first MikroTik router over WireGuard",
      d: "Last-seen and provisioning status appear here.",
    },
  ];

  return (
    <div className="flex flex-col gap-5 max-w-4xl w-full">
      <div className="flex flex-col gap-1.5">
        <span className="font-mono text-[11px] tracking-[0.08em] uppercase text-text-meta">
          Frixel Connect · ISP billing
        </span>
        <h1 className="m-0 text-2xl font-semibold tracking-[-0.015em] text-text-primary">
          Frixel Connect
        </h1>
      </div>

      <section className="card p-6 flex flex-col gap-4 bg-surface-0 border border-border-card rounded-[10px]">
        <StatusPill variant="info" label="Pre-launch" />

        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-lg font-semibold text-text-primary">
            No ISP tenants yet.
          </h2>
          <p className="m-0 text-[13.5px] text-text-secondary leading-relaxed max-w-2xl">
            Connect is pre-launch. This area shows setup until the first pilot ISP signs, then tenants, M-Pesa payments and routers appear here.
          </p>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <div className="flex justify-between items-center">
            <span className="font-mono text-[11px] tracking-[0.08em] uppercase text-text-meta">
              Setup
            </span>
            <span className="font-mono text-xs text-text-secondary">0 of 3 done</span>
          </div>

          <div className="flex flex-col divide-y divide-[#171717]">
            {steps.map((st, i) => (
              <div key={i} className="flex gap-3 items-center py-3">
                <span className="w-4.5 h-4.5 rounded border border-[#3D3D3D] shrink-0" />
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-text-primary">{st.t}</span>
                  <span className="text-xs text-text-meta">{st.d}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2">
          <Button variant="primary" disabled title="Not built yet: the Connect module does not exist">Store Daraja sandbox credentials</Button>
        </div>
      </section>

      <section className="card p-4 border border-dashed border-[#232323] bg-surface-0/50 rounded-[10px] flex flex-col gap-1.5">
        <h3 className="m-0 text-sm font-semibold text-text-secondary">
          Unlocks after setup
        </h3>
        <p className="m-0 text-xs text-text-meta">
          Tenants · Resellers · M-Pesa payments and reconciliation (idempotent, step-up for refunds) · MikroTik routers.
        </p>
      </section>
    </div>
  );
}

