import type { Metadata } from "next";
import { Alert } from "@/components/ui";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ created?: string }> }) {
  const { created } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      {created === "1" ? <Alert tone="ok">Account created. Sign in with your email and password to set up your authenticator.</Alert> : null}
      <SignInForm />
    </>
  );
}
