"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Read-aloud with the browser Web Speech API (docs 02 §5).
 *  - never starts by itself; every start is a click or keypress on a control;
 *  - play / pause / resume / stop, voice and rate (0.6-1.6), whole lesson or one section;
 *  - voices load late in some browsers, so we listen for `voiceschanged`;
 *  - status text is a polite live region that announces STATE CHANGES only ("Reading: …", "Paused"), never the lesson text;
 *  - speech never touches progress or quiz state.
 */
export type SpeechSection = { id: string; title: string; text: string };
export const READ_ALOUD_EVENT = "frixel:read-aloud";

export function collectSections(article: HTMLElement): SpeechSection[] {
  const sections: SpeechSection[] = [];
  let current: SpeechSection = { id: "intro", title: "Introduction", text: "" };
  const flush = () => { if (current.text.trim()) sections.push(current); };
  for (const el of Array.from(article.children)) {
    if (el.tagName === "H2") {
      flush();
      const title = (el.firstChild?.textContent ?? el.textContent ?? "Section").trim();
      current = { id: el.id, title, text: `${title}. ` };
    } else if (el.tagName !== "PRE" && !el.classList.contains("retrieval")) {
      current.text += `${(el as HTMLElement).innerText} `; // code is skipped: reading it aloud is rarely helpful; unrevealed retrieval answers stay hidden
    } else if (el.classList.contains("retrieval")) {
      const label = el.querySelector(".retrieval-label")?.textContent ?? "Think first";
      const prompt = Array.from(el.children).filter((c) => c.tagName === "P" && !c.classList.contains("retrieval-label")).map((c) => (c as HTMLElement).innerText).join(" ");
      current.text += `${label}. ${prompt} `;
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

export function useReadAloud(articleId: string) {
  // Feature detection without an effect: null on the server, the real answer in the browser.
  const supported = useSyncExternalStore(() => () => {}, () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window, () => null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState("");
  const [rate, setRate] = useState(1);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [status, setStatus] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null); // "all" or a section id
  const run = useRef(0);

  useEffect(() => {
    if (!supported) return;
    const load = () => {
      const v = window.speechSynthesis.getVoices();
      setVoices(v);
      setVoiceURI((cur) => cur || v.find((x) => x.default)?.voiceURI || v[0]?.voiceURI || "");
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => { window.speechSynthesis.removeEventListener("voiceschanged", load); window.speechSynthesis.cancel(); };
  }, [articleId, supported]);

  const speak = useCallback((list: SpeechSection[], id: string) => {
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
      if (!item) { setState("idle"); setActiveId(null); setStatus("Finished reading."); return; }
      const u = new SpeechSynthesisUtterance(item.text);
      if (voice) u.voice = voice;
      u.rate = rate;
      if (item.first) setStatus(`Reading: ${item.title}`);
      u.onend = next;
      u.onerror = () => { if (my === run.current) { setState("idle"); setActiveId(null); setStatus("Reading stopped."); } };
      synth.speak(u);
    };
    setActiveId(id);
    setState("playing");
    next();
  }, [voices, voiceURI, rate]);

  /** Read the CURRENT article text at click time (no stale copy). `which` = "all" or a section id. */
  const play = useCallback((which: string) => {
    const article = document.getElementById(articleId);
    const sections = article ? collectSections(article) : [];
    speak(which === "all" ? sections : sections.filter((s) => s.id === which), which);
  }, [articleId, speak]);
  const pause = useCallback(() => { window.speechSynthesis.pause(); setState("paused"); setStatus("Paused."); }, []);
  const resume = useCallback(() => { window.speechSynthesis.resume(); setState("playing"); setStatus("Resumed."); }, []);
  const stop = useCallback(() => { run.current++; window.speechSynthesis.cancel(); setState("idle"); setActiveId(null); setStatus("Stopped."); }, []);

  // The app header's "Listen" shortcut sends this event: toggle whole-lesson playback.
  useEffect(() => {
    if (!supported) return;
    const onEvent = () => { if (state === "idle") play("all"); else if (state === "playing") pause(); else resume(); };
    window.addEventListener(READ_ALOUD_EVENT, onEvent);
    return () => window.removeEventListener(READ_ALOUD_EVENT, onEvent);
  }, [supported, state, play, pause, resume]);

  return { supported, voices, voiceURI, setVoiceURI, rate, setRate, state, status, activeId, play, pause, resume, stop };
}
export type ReadAloud = ReturnType<typeof useReadAloud>;
