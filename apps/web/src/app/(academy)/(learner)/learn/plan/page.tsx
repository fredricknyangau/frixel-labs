import { redirect } from "next/navigation";
import { StudyResolver } from "@/features/learn/session-flow/load";
import { paths } from "@/lib/routes";

export const metadata = { title: "Study session", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Old address of the session page. Until the proxy redirect lands, it forwards to the new routes. */
export default async function Page({ searchParams }: { searchParams: Promise<{ own?: string }> }) {
  const { own } = await searchParams;
  if (own === "1") redirect(paths.ownSession(true));
  return <StudyResolver />;
}
