import { OwnSessionStart } from "@/features/learn/session-flow/own-start";
import { SessionPage } from "@/features/learn/session-flow/load";

export const metadata = { title: "Own session", robots: { index: false } };
export const dynamic = "force-dynamic";

/** /learn/study/own: the start form; with ?run=1 the running own session (the Plan step restores from the server). */
export default async function OwnPage({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const { run } = await searchParams;
  return run === "1" ? <SessionPage own /> : <OwnSessionStart />;
}
