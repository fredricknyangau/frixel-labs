import { SessionPage } from "@/features/learn/session-flow/load";

export const metadata = { title: "Study session", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function Page() { return <SessionPage here="/learn/study" />; }
