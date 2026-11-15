"use client";
import { useEffect, useState } from "react";

export type SkeletonVariant = "dashboard" | "list" | "form" | "paper" | "reader" | "map";

const bar = "animate-pulse rounded bg-surface-2 motion-reduce:animate-none";

/** After 3 seconds of loading, say why it is slow: the free-plan API sleeps when idle, and no code change fixes that. */
function WakeNotice() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 3000); return () => clearTimeout(t); }, []);
  return <p role="status" aria-live="polite" className="text-sm text-text-secondary">{slow ? "Waking up the server… the first page after a quiet spell can take a few seconds." : ""}</p>;
}

/**
 * The loading screen of a learner route (slice E8). It shows the shape of the page the moment a tap lands, so a link
 * can be prefetched and the tap is answered at once. Same frame and card as the real pages (`.fx-page`, `.fx-card`).
 * Respects reduced motion. It carries no `id="main-content"`: the real page replaces it when it streams in, and focus on a
 * node that is swapped out is lost (the skip link would strand focus on `<body>`); see `SkipLink`.
 */
export function PageSkeleton({ variant }: { variant: SkeletonVariant }) {
  const frame = variant === "form" || variant === "list" ? "fx-page fx-page-narrow gap-6" : "fx-page gap-6";
  return (
    <main aria-busy="true" aria-label="Loading" data-testid="route-skeleton" className={frame}>
      <div className={`${bar} h-9 w-2/3 max-w-md`} />
      {variant === "dashboard" && (
        <div className="flex flex-wrap gap-4"><div className={`${bar} h-52 flex-[2_1_420px]`} /><div className={`${bar} h-52 flex-[1_1_240px]`} /></div>
      )}
      {variant === "paper" && <div className={`${bar} min-h-[420px] w-full rounded-xl`} />}
      {variant === "form" && [0, 1, 2].map((i) => <div key={i} className={`${bar} h-40 w-full rounded-xl`} />)}
      {variant === "list" && [0, 1, 2, 3].map((i) => <div key={i} className={`${bar} h-20 w-full rounded-xl`} />)}
      {variant === "reader" && (<><div className={`${bar} h-4 w-1/3`} />{[0, 1, 2, 3, 4].map((i) => <div key={i} className={`${bar} h-4 w-full`} />)}</>)}
      {variant === "map" && <div className="grid gap-4 medium:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className={`${bar} h-32 rounded-xl`} />)}</div>}
      <WakeNotice />
    </main>
  );
}
