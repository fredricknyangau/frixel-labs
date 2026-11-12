import type { Metadata } from "next";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "Brand" };

// Static map so Tailwind sees every class name. Values mirror the tokens in apps/web/src/app/globals.css.
const COLORS = [
  { token: "canvas", hex: "#000000", use: "Page background", swatch: "bg-canvas" },
  { token: "surface-1", hex: "#141414", use: "Cards, table headers", swatch: "bg-surface-1" },
  { token: "surface-2", hex: "#1E1E1E", use: "Raised surfaces, inputs", swatch: "bg-surface-2" },
  { token: "border", hex: "#2A2A2A", use: "Dividers and outlines", swatch: "bg-border" },
  { token: "text-primary", hex: "#F5F5F0", use: "Body and headings", swatch: "bg-text-primary" },
  { token: "text-secondary", hex: "#A8ADA4", use: "Supporting text", swatch: "bg-text-secondary" },
  { token: "accent", hex: "#C6F115", use: "Primary actions and focus only", swatch: "bg-accent" },
  { token: "success", hex: "#5FD98A", use: "Positive status (always with text)", swatch: "bg-success" },
  { token: "warning", hex: "#F2B84B", use: "Needs attention (always with text)", swatch: "bg-warning" },
  { token: "danger", hex: "#F0554C", use: "Errors and destructive status (always with text)", swatch: "bg-danger" },
  { token: "info", hex: "#5B9BF0", use: "Links and informational status", swatch: "bg-info" },
] as const;

export default function BrandPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Brand</h1>
      <p className="text-text-secondary">A read-only reference for the visual identity the console follows. The source of truth is the design tokens in <span className="font-mono text-sm">apps/web/src/app/globals.css</span> and the rules in <span className="font-mono text-sm">.claude/rules/frontend.md</span>; this page does not define anything new.</p>

      <Card className="space-y-4">
        <h2 className="text-lg font-medium">Colour</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {COLORS.map((c) => (
            <li key={c.token} className="flex items-center gap-3">
              <span aria-hidden="true" className={`size-10 shrink-0 rounded border border-border ${c.swatch}`} />
              <span>
                <span className="block font-mono text-sm">{c.token} <span className="text-text-secondary">{c.hex}</span></span>
                <span className="block text-sm text-text-secondary">{c.use}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-text-secondary">Dark first. The accent is reserved for primary actions and focus. Status is always text plus colour, never colour alone.</p>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-medium">Type</h2>
        <p className="text-base">Inter for interface and body text. <span className="text-text-secondary">The quick brown fox jumps over the lazy dog.</span></p>
        <p className="font-mono text-sm">JetBrains Mono for code, ids and timestamps: 018f0000-0000-7000-8000-000000000001 · 2026-11-08 09:30 UTC</p>
        <p className="text-sm text-text-secondary">No other typeface in the console. (The marketing site and Academy have recorded exceptions in <span className="font-mono">.claude/rules/frontend.md</span>; they do not apply here.)</p>
      </Card>

      <Card className="space-y-2">
        <h2 className="text-lg font-medium">Principles</h2>
        <ul className="list-disc space-y-1 pl-5 text-text-secondary">
          <li>Restrained and precision-oriented: dense tables, no decorative effects.</li>
          <li>Accessible by default: semantic HTML, visible focus, labelled controls, reduced-motion respected.</li>
          <li>Interactive targets are at least 40px tall.</li>
          <li>Anything destructive asks for a reason, which is recorded in the audit log.</li>
        </ul>
      </Card>
    </div>
  );
}
