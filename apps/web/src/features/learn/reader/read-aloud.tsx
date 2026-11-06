"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Read-aloud with the browser Web Speech API (docs 02 §5).
 *  - never starts by itself; every start is a click;
 *  - play / pause / resume / stop, voice and rate (0.6-1.6);
 *  - voices load late in some browsers, so we listen for `voiceschanged`;
 *  - status text lives in a polite aria-live region and only announces
 *    state changes ("Reading: …", "Paused"), never the lesson text itself;
 *  - speech never touches progress or quiz state.
 */
type Section = { id: string; title: string; text: string };

function collectSections(article: HTMLElement): Section[] {
  const sections: Section[] = [];
  let current: Section = { id: "intro", title: "Introduction", text: "" };
  const flush = () => { if (current.text.trim()) sections.push(current); };
  for (const el of Array.from(article.children)) {
    if (el.tagName === "H2") {
      flush();
      current = { id: el.id, title: el.textContent ?? "Section", text: `${el.textContent}. ` };
    } else if (el.tagName !== "PRE") {
      current.text += `${(el as HTMLElement).innerText} `; // skip code blocks: reading code aloud is rarely helpful
    }
  }
  flush();
  return sections;
}

/** Long utterances are unreliable in some engines; speak sentence-sized chunks. */
function chunk(text: string): string[] {
  const sentences = text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]?\s*/g) ?? [text];
  const out: string[] = [];
  let buf = "";
  for (const s of sentences) {
    if ((buf + s).length > 220) { if (buf) out.push(buf); buf = s; } else buf += s;
  }
  if (buf.trim()) out.push(buf);
  return out;
}

export function ReadAloud({ articleId, toc }: { articleId: string; toc: { id: string; text: string; level: number }[] }) {
  // Feature detection without an effect: null on the server, real answer in the browser.
  const supported = useSyncExternalStore(
    () => () => {},
    () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window,
    () => null,
  );
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState("");
  const [rate, setRate] = useState(1);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [status, setStatus] = useState("");
  const options = toc.filter((t) => t.level === 2);
  const [target, setTarget] = useState("all");
  const run = useRef(0); // incremented to cancel any queued chunks

  useEffect(() => {
    if (!supported) return;
    const load = () => {
      const v = window.speechSynthesis.getVoices();
      setVoices(v);
      setVoiceURI((cur) => cur || v.find((x) => x.default)?.voiceURI || v[0]?.voiceURI || "");
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      window.speechSynthesis.cancel(); // leaving the page stops speech
    };
  }, [articleId, supported]);

  const speak = useCallback((list: Section[]) => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const my = ++run.current;
    const queue = list.flatMap((s) => chunk(s.text).map((text, i) => ({ text, title: s.title, first: i === 0 })));
    if (queue.length === 0) return;
    const voice = voices.find((v) => v.voiceURI === voiceURI);
    let index = 0;
    const next = () => {
      if (my !== run.current) return;
      const item = queue[index++];
      if (!item) { setState("idle"); setStatus("Finished reading."); return; }
      const u = new SpeechSynthesisUtterance(item.text);
      if (voice) u.voice = voice;
      u.rate = rate;
      if (item.first) setStatus(`Reading: ${item.title}`);
      u.onend = next;
      u.onerror = () => { if (my === run.current) { setState("idle"); setStatus("Reading stopped."); } };
      synth.speak(u);
    };
    setState("playing");
    next();
  }, [voices, voiceURI, rate]);

  const start = () => {
    // Read the CURRENT article text at click time (no stale copy in state).
    const article = document.getElementById(articleId);
    const sections = article ? collectSections(article) : [];
    speak(target === "all" ? sections : sections.filter((s) => s.id === target));
  };
  const pause = () => { window.speechSynthesis.pause(); setState("paused"); setStatus("Paused."); };
  const resume = () => { window.speechSynthesis.resume(); setState("playing"); setStatus("Resumed."); };
  const stop = () => { run.current++; window.speechSynthesis.cancel(); setState("idle"); setStatus("Stopped."); };

  const btn = "inline-flex min-h-11 items-center justify-center rounded-full border border-border px-4 text-sm font-medium hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50";

  if (supported === null) return null;
  return (
    <section aria-labelledby="ra-h" className="rounded-lg border border-border bg-surface-1 p-4">
      <h2 id="ra-h" className="text-sm font-semibold">Read aloud</h2>
      {!supported ? (
        <p className="mt-2 text-sm text-text-secondary">Your browser does not support read-aloud. The lesson text above is unaffected; try a current desktop or mobile browser.</p>
      ) : (
        <>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="text-sm">Part to read
              <select value={target} onChange={(e) => setTarget(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-canvas px-2">
                <option value="all">Whole lesson</option>
                {options.map((s) => <option key={s.id} value={s.id}>{s.text}</option>)}
              </select>
            </label>
            <label className="text-sm">Voice
              <select value={voiceURI} onChange={(e) => setVoiceURI(e.target.value)} disabled={voices.length === 0} className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-canvas px-2">
                {voices.length === 0 && <option>Default voice</option>}
                {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
              </select>
            </label>
            <label className="text-sm">Speed: {rate.toFixed(1)}×
              <input type="range" min={0.6} max={1.6} step={0.1} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="mt-3 block min-h-6 w-full" />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {state === "idle" && <button type="button" className={btn} onClick={start}>Play</button>}
            {state === "playing" && <button type="button" className={btn} onClick={pause}>Pause</button>}
            {state === "paused" && <button type="button" className={btn} onClick={resume}>Resume</button>}
            <button type="button" className={btn} onClick={stop} disabled={state === "idle"}>Stop</button>
          </div>
        </>
      )}
      <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-text-secondary">{status}</p>
    </section>
  );
}
