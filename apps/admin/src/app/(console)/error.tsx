"use client";

import { Button } from "@/components/ui";

/** Render failure inside the console shell. The message is generic on purpose: never surface server error text. */
export default function ConsoleError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 py-16" role="alert">
      <h1 className="m-0 text-xl font-semibold">This page could not be shown</h1>
      <p className="m-0 text-sm text-text-secondary">Something went wrong while loading it. Your data was not changed. Try again, and if it keeps happening, tell an admin.</p>
      <div><Button onClick={reset}>Try again</Button></div>
    </div>
  );
}
