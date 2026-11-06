/** Shown for any content that is not review_status = approved (draft content must never look final). */
export function DraftBanner({ reviewStatus }: { reviewStatus: string }) {
  if (reviewStatus === "approved") return null;
  return (
    <div role="note" className="rounded-lg border border-warning/50 bg-warning/10 px-4 py-3 text-sm">
      <strong className="font-medium">Draft, under review.</strong>{" "}
      <span className="text-text-secondary">This material has not been technically reviewed yet. Treat it as a preview and report anything that looks wrong.</span>
    </div>
  );
}
