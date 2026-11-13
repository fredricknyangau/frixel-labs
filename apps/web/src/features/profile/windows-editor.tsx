"use client";
import { useMemo, useState } from "react";
import { apiSend } from "@/features/study/study-api";
import type { StudyWindow } from "@/features/study/types";
import { fieldErrors } from "@/lib/field-errors";
import { ghostBtn, primaryBtn, SaveStatus, secondaryBtn } from "./ui";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MAX = 21;
const MIN_LEN = 15;
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const minutes = (t: string) => { const [h, m] = t.split(":").map(Number); return h! * 60 + m!; };
const STARTS = Array.from({ length: 96 }, (_, i) => clock(i * 15)); // 00:00 .. 23:45
const ENDS = Array.from({ length: 96 }, (_, i) => clock((i + 1) * 15)); // 00:15 .. 24:00
type Row = { key: string; weekday: number; start: string; end: string };
let counter = 0;
const nextKey = () => `w${++counter}`;

/** Problems per row key, by the same rules the API enforces (so overlaps show before saving). */
function problems(rows: Row[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rows) {
    const s = minutes(r.start), e = minutes(r.end);
    if (e <= s) out[r.key] = "Ends before it starts. A window can’t cross midnight; add two windows instead.";
    else if (e - s < MIN_LEN) out[r.key] = `At least ${MIN_LEN} minutes.`;
  }
  for (let d = 0; d < 7; d++) {
    const day = rows.filter((r) => r.weekday === d && !out[r.key]).sort((a, b) => minutes(a.start) - minutes(b.start));
    for (let i = 1; i < day.length; i++) if (minutes(day[i]!.start) < minutes(day[i - 1]!.end)) out[day[i]!.key] = "Overlaps another window on this day.";
  }
  return out;
}

/** Section 3: preferred study times as a plan, not a gate. Seven days; each day lists its windows; one Save replaces them all. */
export function WindowsEditor({ initial, timeZone }: { initial: StudyWindow[]; timeZone: string }) {
  const [rows, setRows] = useState<Row[]>(() => initial.map((w) => ({ key: nextKey(), weekday: w.weekday, start: w.start, end: w.end })));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const local = useMemo(() => problems(rows), [rows]);
  const bad = Object.keys(local).length > 0;

  const edit = (key: string, patch: Partial<Row>) => { setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r))); setMessage(""); setServerErrors({}); };
  function add(weekday: number) {
    setRows((rs) => {
      const last = rs.filter((r) => r.weekday === weekday).sort((a, b) => minutes(a.end) - minutes(b.end)).at(-1);
      const s = last ? Math.min(minutes(last.end), 22 * 60) : 19 * 60;
      return [...rs, { key: nextKey(), weekday, start: clock(s), end: clock(Math.min(s + 120, 24 * 60)) }];
    });
    setMessage("");
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (bad) return;
    setSaving(true); setMessage(""); setFailure(""); setServerErrors({});
    const r = await apiSend<{ windows: StudyWindow[] }>("PUT", "/academy/me/study-windows", { windows: rows.map(({ weekday, start, end }) => ({ weekday, start, end })) });
    setSaving(false);
    if (r.ok) { setMessage(rows.length === 0 ? "Saved. No study times set." : "Saved."); return; }
    if (r.status === 400) {
      const fe = fieldErrors(r.details); const map: Record<string, string> = {};
      for (const [field, text] of Object.entries(fe)) { const m = /^windows\.(\d+)\./.exec(field); if (m && rows[Number(m[1])]) map[rows[Number(m[1])]!.key] = text; }
      setServerErrors(map); setFailure(fe.windows ?? "Check the study times marked above.");
    } else setFailure(r.message ?? "Could not save your study times.");
  }
  const sel = "min-h-11 rounded-lg border border-border bg-black px-2 text-base text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-[invalid=true]:border-danger";
  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4">
      <p className="text-sm text-text-secondary">Times are in <span className="font-mono text-text-primary">{timeZone}</span>. They are a plan, not a rule: you can always study at other times. {rows.length}/{MAX} windows.</p>
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
        {DAYS.map((name, d) => {
          const day = rows.filter((r) => r.weekday === d);
          return (
            <li key={name} className="flex flex-col gap-2 p-3 medium:flex-row medium:items-start medium:gap-4">
              <h3 className="w-28 flex-none pt-2.5 text-sm font-medium">{name}</h3>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {day.length === 0 && <p className="pt-2.5 text-sm text-text-secondary">No window</p>}
                {day.map((r) => {
                  const err = local[r.key] ?? serverErrors[r.key];
                  return (
                    <div key={r.key}>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="sr-only" htmlFor={`${r.key}-s`}>{name} window start</label>
                        <select id={`${r.key}-s`} className={sel} value={r.start} aria-invalid={err ? true : undefined} aria-describedby={err ? `${r.key}-e` : undefined} onChange={(e) => edit(r.key, { start: e.target.value })}>{STARTS.map((t) => <option key={t}>{t}</option>)}</select>
                        <span aria-hidden="true">to</span>
                        <label className="sr-only" htmlFor={`${r.key}-t`}>{name} window end</label>
                        <select id={`${r.key}-t`} className={sel} value={r.end} aria-invalid={err ? true : undefined} aria-describedby={err ? `${r.key}-e` : undefined} onChange={(e) => edit(r.key, { end: e.target.value })}>{ENDS.map((t) => <option key={t}>{t}</option>)}</select>
                        <button type="button" className={ghostBtn} aria-label={`Remove ${name} window ${r.start} to ${r.end}`} onClick={() => { setRows((rs) => rs.filter((x) => x.key !== r.key)); setMessage(""); }}>Remove</button>
                      </div>
                      <p id={`${r.key}-e`} role="alert" className="mt-1 text-[0.8125rem] font-semibold text-danger">{err ?? ""}</p>
                    </div>
                  );
                })}
                <div><button type="button" className={secondaryBtn} disabled={rows.length >= MAX} onClick={() => add(d)} aria-label={`Add a ${name} window`}>Add window</button></div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className={primaryBtn} disabled={saving || bad}>Save study times</button>
        <SaveStatus saving={saving} message={message} error={failure || (bad ? "Fix the windows marked above to save." : "")} />
      </div>
    </form>
  );
}
