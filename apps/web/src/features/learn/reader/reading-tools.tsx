"use client";
import { buttonClass } from "@/components/ui/button";
import { Outline, type PagedReader, type ReadAloud } from "./paged";

const pill = buttonClass({ shape: "md", variant: "outline" });

/**
 * Everything the learner does TO the reading, in one panel (the "Reading" tab of the session tools, and the lesson page's
 * tools): the pages outline, read aloud (Listen, Pause, Stop, voice and speed), Plain reading and Jump to takeaways. There is
 * no floating toolbar; this panel is fixed beside the paper on a wide screen and opens as a sheet on a phone.
 * `active`: the reader is on screen (the Focus step). Outside it the controls have nothing to act on, so the panel says so.
 */
export function ReadingTools({ r, ra, sections, plain, onTogglePlain, jumpLabel, active = true }: {
  r: PagedReader; ra: ReadAloud; sections: { id: string }[]; plain: boolean; onTogglePlain: () => void; jumpLabel?: string; active?: boolean;
}) {
  const { page, last } = r;
  const reading = ra.state !== "idle";
  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="rt-pages-h">
        <h3 id="rt-pages-h" className="m-0 mb-2 fx-mono-label font-medium text-fx-subtle">PAGES</h3>
        {active ? <Outline r={r} /> : <p className="m-0 text-sm text-text-secondary">The lesson pages open in the Focus step.</p>}
        {active && jumpLabel && <button type="button" className={`${pill} mt-3`} onClick={() => r.go(last)} disabled={page === last}>{jumpLabel}</button>}
      </section>

      <section aria-labelledby="rt-listen-h" className="flex flex-col gap-3">
        <h3 id="rt-listen-h" className="m-0 fx-mono-label font-medium text-fx-subtle">LISTEN</h3>
        {ra.supported ? (
          <>
            <div className="flex flex-wrap gap-2">
              {ra.state === "idle" && <button type="button" className={pill} disabled={!active} onClick={() => ra.play(sections[page - 1]?.id ?? "all")}>{page > 0 && page < last ? "Listen to this page" : "Listen to lesson"}</button>}
              {ra.state === "playing" && <button type="button" className={pill} onClick={ra.pause}>Pause</button>}
              {ra.state === "paused" && <button type="button" className={pill} onClick={ra.resume}>Resume</button>}
              <button type="button" className={pill} onClick={ra.stop} disabled={!reading}>Stop</button>
            </div>
            <label className="block text-sm text-text-primary">Voice
              <select value={ra.voiceURI} onChange={(e) => ra.setVoiceURI(e.target.value)} disabled={ra.voices.length === 0} className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-canvas px-2">
                {ra.voices.length === 0 && <option>Default voice</option>}
                {ra.voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
              </select>
            </label>
            <label className="block text-sm text-text-primary">Speed: {ra.rate.toFixed(1)}×
              <input type="range" min={0.6} max={1.6} step={0.1} value={ra.rate} onChange={(e) => ra.setRate(Number(e.target.value))} className="mt-2 block h-11 w-full" />
            </label>
            <p role="status" aria-live="polite" className={`m-0 text-sm ${ra.status ? "text-text-primary" : "sr-only"}`}>{ra.status}</p>
          </>
        ) : (
          <p role="status" className="m-0 text-sm text-text-secondary">{ra.supported === false ? "Your browser does not support read-aloud. The lesson text is unaffected; try a current desktop or mobile browser." : ""}</p>
        )}
      </section>

      <section aria-labelledby="rt-style-h">
        <h3 id="rt-style-h" className="m-0 mb-2 fx-mono-label font-medium text-fx-subtle">READING STYLE</h3>
        <button type="button" role="switch" aria-checked={plain} onClick={onTogglePlain} className={`${pill} ${plain ? "border-accent" : ""}`}>
          <span aria-hidden className={`relative inline-block h-5 w-9 rounded-full border ${plain ? "border-accent bg-accent/30" : "border-border bg-surface-2"}`}><span className={`absolute top-0.5 size-3.5 rounded-full bg-text-primary transition-[left] ${plain ? "left-[1.1rem]" : "left-0.5"}`} /></span>
          Plain reading
        </button>
      </section>
    </div>
  );
}
