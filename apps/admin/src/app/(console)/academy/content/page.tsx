import type { Metadata } from "next";
import Link from "next/link";
import { Alert, Card, StatusPill } from "@/components/ui";
import { apiGet } from "@/lib/api";
import { eatFull, shortSha } from "@/lib/format";
import { failureView } from "@/lib/page-errors";
import type { ContentStatus, PublishRun } from "@/lib/types";
import { PublishRunsTable } from "./publish-runs-table";

export const metadata: Metadata = { title: "Content" };

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  const { cursor } = await searchParams;
  const query = new URLSearchParams({ limit: "20" });
  if (cursor) query.set("cursor", cursor);
  const [status, runs] = await Promise.all([
    apiGet<ContentStatus>("/admin/academy/content-status"),
    apiGet<{ items: PublishRun[]; next_cursor: string | null }>(`/admin/academy/publish-runs?${query}`),
  ]);

  return (
    <div className="flex flex-col gap-4 max-w-6xl w-full mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <h1 className="m-0 text-2xl font-semibold tracking-tight">Content</h1>
          <p className="m-0 text-sm text-text-secondary">
            Lessons are written in Git (<span className="font-mono">content/academy/</span>) and published by CI when a change reaches <span className="font-mono">main</span>.
          </p>
        </div>
        <Link
          href="/academy/content/editor"
          className="inline-flex min-h-9 items-center justify-center rounded-md bg-accent px-3.5 text-xs font-medium text-black transition-[background-color,box-shadow] duration-200 hover:bg-accent-hover hover:shadow-[0_0_0_4px_rgb(198_241_21/0.15),0_0_24px_rgb(198_241_21/0.22)]"
        >
          Open Markdown editor
        </Link>
      </div>

      {!status.ok ? (
        failureView(status, "content status")
      ) : (
        <>
          {status.data.stale_running ? (
            <Alert>A publish run has been &ldquo;running&rdquo; for more than 15 minutes. It may have crashed. Check the CI run, then re-run the job; publishing is safe to repeat.</Alert>
          ) : null}
          {status.data.latest_run?.status === "failed" ? (
            <Alert>
              The latest publish failed ({eatFull(status.data.latest_run.started_at)} EAT). What is live has not changed.
              {status.data.latest_run.error ? <span className="mt-1 block whitespace-pre-wrap font-mono">{status.data.latest_run.error}</span> : null}
            </Alert>
          ) : null}
          <Card className="space-y-2">
            <h2 className="m-0 text-base font-medium">Live content</h2>
            {status.data.live ? (
              <p className="m-0 text-sm">
                Last successful publish <strong>{eatFull(status.data.live.finished_at)} EAT</strong> from commit{" "}
                <span className="font-mono">{shortSha(status.data.live.git_sha)}</span>.
              </p>
            ) : (
              <p className="m-0 text-sm text-text-secondary">No successful publish has been recorded yet. Runs started before this page existed are not in the history.</p>
            )}
            <p className="m-0 text-xs text-text-meta">
              Latest run: {status.data.latest_run ? <StatusPill variant={status.data.latest_run.status === "succeeded" ? "ok" : status.data.latest_run.status === "failed" ? "bad" : "info"}>{status.data.latest_run.status}</StatusPill> : "none"}
              {" · "}<Link className="underline" href="/academy/courses">Courses</Link>
            </p>
          </Card>
        </>
      )}

      <section aria-labelledby="h-runs" className="flex flex-col gap-2.5">
        <h2 id="h-runs" className="m-0 text-[15px] font-semibold">Publish history</h2>
        {runs.ok ? (
          <>
            <PublishRunsTable items={runs.data.items} />
            {runs.data.next_cursor ? <Link className="inline-flex min-h-11 items-center text-info underline" href={`/academy/content?cursor=${runs.data.next_cursor}`}>Older runs</Link> : null}
          </>
        ) : (
          failureView(runs, "publish history")
        )}
      </section>
    </div>
  );
}
