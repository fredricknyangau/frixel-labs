"use client";
import { useRef, useState } from "react";
import { TargetControl } from "@/features/study/target-control";
import { apiSend } from "@/lib/client-api";

/** Weekly goal picker: saves weeklySessionTarget (null = no target). A custom number is saved once typing pauses. */
export function GoalPicker({ initial }: { initial: number | null }) {
  const [goal, setGoal] = useState<number | null>(initial);
  const [msg, setMsg] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function change(n: number | null) {
    const prev = goal; setGoal(n);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const r = await apiSend("PUT", "/academy/me/preferences", { weeklySessionTarget: n });
      if (!r.ok) { setGoal(prev); setMsg("Could not save your goal. Try again."); } else setMsg("");
    }, 400);
  }
  return (
    <div className="flex flex-col gap-2.5">
      <TargetControl label="Weekly goal" value={goal} onChange={change} />
      <p role="alert" className="text-sm text-error-text">{msg}</p>
    </div>
  );
}
