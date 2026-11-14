"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiSend } from "./study-api";
import { chipClass } from "./chip";

/** Plain reading (role=switch), saved to the account so it follows the learner across devices. */
export function PlainSwitch({ initial }: { initial: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  async function toggle() {
    const next = !on; setOn(next);
    const r = await apiSend("PUT", "/academy/me/preferences", { plainReading: next });
    if (!r.ok) setOn(!next); else router.refresh();
  }
  return (
    <button type="button" role="switch" aria-checked={on} onClick={toggle} className={chipClass(on, "paper")}>
      Plain reading: {on ? "on" : "off"}
    </button>
  );
}
