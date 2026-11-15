import { redirect } from "next/navigation";
import { StudyResolver } from "@/features/learn/session-flow/load";
import { paths } from "@/lib/routes";

export const metadata = { title: "Study session", robots: { index: false } };
export const dynamic = "force-dynamic";

/** /learn/study: sends the learner to their next lesson (307). `?own=1` is the old running-own-session address. */
export default async function Page({ searchParams }: { searchParams: Promise<{ own?: string }> }) {
  const { own } = await searchParams;
  if (own === "1") redirect(paths.ownSession(true));
  return <StudyResolver />;
}
