"use client";

import { useState } from "react";
import { NotebookPanel } from "@/components/notebook";
import { CodeCopy } from "./reader/code-copy";
import type { Guide } from "./types";

/**
 * Setup guide reader (docs 05). The learner chooses an operating system FIRST. Only a platform that a
 * maintainer has verified has steps; the others say plainly that they are not covered. Verified / not verified
 * labels and the tested versions are always visible. Frixel never runs anything on the learner's machine.
 */
export function GuideReader({ guide }: { guide: Guide }) {
  const verified = guide.platforms.filter((p) => p.verified);
  const [choice, setChoice] = useState(verified[0]?.id ?? guide.platforms[0]!.id);
  const platform = guide.platforms.find((p) => p.id === choice)!;
  return (
    <div className="mt-8" data-reading="notebook">
      <NotebookPanel variant="ruled" className="p-4 pl-12 sm:p-6 sm:pl-14">
        <fieldset>
          <legend className="font-medium">1. Choose your operating system</legend>
          <div className="mt-3 space-y-2">
            {guide.platforms.map((p) => (
              <label key={p.id} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 ${choice === p.id ? "border-accent bg-accent/[0.05]" : "border-border"}`}>
                <input type="radio" name="os" value={p.id} checked={choice === p.id} onChange={() => setChoice(p.id)} className="mt-1 size-5 accent-[#C6F115]" />
                <span>
                  <span className="font-medium">{p.label}</span>{" "}
                  <span className={`ml-1 rounded-full border px-2 py-0.5 text-xs ${p.verified ? "border-success/50 text-success" : "border-warning/50 text-warning"}`}>{p.verified ? "Verified" : "Not verified"}</span>
                  {p.note && <span className="mt-0.5 block text-sm text-text-secondary">{p.note}</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="font-medium">Last verified</dt><dd className="text-text-secondary">{guide.lastVerified ?? "Never verified"}</dd>
          <dt className="font-medium">Tested versions</dt><dd className="text-text-secondary">{guide.testedVersions.join(", ") || "None recorded"}</dd>
          <dt className="font-medium">Owner / reviewer</dt><dd className="text-text-secondary">{guide.owner} / {guide.reviewer ?? "pending"}</dd>
        </dl>
      </NotebookPanel>

      {platform.verified ? (
        <article className="reader-surface mt-6 p-4 sm:p-8" aria-label={`Steps for ${platform.label}`}>
          <div id="guide-article" className="lesson-prose" dangerouslySetInnerHTML={{ __html: guide.bodyHtml }} />
          <CodeCopy articleId="guide-article" />
        </article>
      ) : (
        <p role="note" className="mt-6 rounded-lg border border-warning/50 bg-warning/10 px-4 py-3 text-sm">
          <strong className="font-medium">{platform.label} is not covered by this guide.</strong> It has not been tested by a maintainer, so no steps are offered rather than steps that might not work. Choose a verified system above, or ask the Academy team.
        </p>
      )}
    </div>
  );
}
