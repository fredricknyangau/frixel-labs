"use client";
import { apiSend } from "@/lib/client-api";
import { clearLearnerLocalData } from "@/lib/local-data";

export const SIGN_OUT_ERROR = "Couldn't sign out. Check your connection and try again.";

/** Ends the session. A 401 means there was no session left, which counts as signed out. On success, local learner data is cleared. */
export async function endSession(): Promise<boolean> {
  const res = await apiSend("POST", "/auth/logout");
  if (!res.ok && res.status !== 401) return false;
  clearLearnerLocalData();
  return true;
}
