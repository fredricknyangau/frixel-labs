import { SessionPage } from "@/features/learn/session-flow/load";

export const metadata = { title: "Study session", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ own?: string }> }) {
  const { own } = await searchParams;
  return <SessionPage here="/learn/study" own={own === "1"} />;
}
