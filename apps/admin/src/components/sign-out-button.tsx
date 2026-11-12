"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { apiSend } from "@/lib/client-api";

export function SignOutButton() {
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      onClick={async () => {
        await apiSend("POST", "/auth/logout");
        router.replace("/sign-in");
        router.refresh();
      }}
    >
      Sign out
    </Button>
  );
}
