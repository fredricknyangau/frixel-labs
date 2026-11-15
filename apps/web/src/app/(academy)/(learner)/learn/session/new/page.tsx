import { OwnSessionStart } from "@/features/learn/session-flow/own-start";

export const metadata = { title: "Start my own session", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function NewSession() {
  return <OwnSessionStart />;
}
