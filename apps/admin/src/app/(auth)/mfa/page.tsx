import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui";
import { apiGet } from "@/lib/api";
import { MfaFlow } from "./mfa-flow";

export const metadata: Metadata = { title: "Authenticator" };

interface MfaStatus {
  required: boolean;
  enrolled: boolean;
  verified: boolean;
}

export default async function MfaPage() {
  const status = await apiGet<MfaStatus>("/auth/mfa/status");
  if (!status.ok) {
    if (status.status === 401) redirect("/sign-in");
    return <Alert>The server could not be reached. Try again in a moment.</Alert>;
  }
  if (!status.data.required) redirect("/sign-in"); // not a staff account
  if (status.data.verified) redirect("/");
  return <MfaFlow enrolled={status.data.enrolled} />;
}
