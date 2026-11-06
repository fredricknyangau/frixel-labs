import { Fragment, type CSSProperties } from "react";

export type HeadlineLine = { text: string; serif?: boolean };

/**
 * Display headline with a word-by-word blur-in. Server component: the words are
 * real text in the initial HTML and the motion is a CSS animation (.enter), so
 * the heading is readable and paintable before any JavaScript runs.
 * Lines marked `serif` use the italic display serif; that sans/serif contrast
 * is the core typographic move of the page.
 */
export function SplitHeadline({
  lines,
  id,
  className = "",
  delay = 150,
  as: Tag = "h1",
}: {
  lines: readonly HeadlineLine[];
  id?: string;
  className?: string;
  /** Milliseconds before the first word starts. */
  delay?: number;
  as?: "h1" | "h2";
}) {
  let index = 0;
  return (
    <Tag id={id} className={`text-balance ${className}`}>
      {lines.map((line, li) => (
        <span
          key={li}
          className={line.serif ? "block font-serif font-normal italic tracking-[-0.01em]" : "block"}
        >
          {line.text.split(" ").map((word, wi) => {
            const i = index++;
            return (
              <Fragment key={wi}>
                {wi > 0 && " "}
                <span className="enter inline-block whitespace-nowrap" style={{ "--d": delay + i * 70 } as CSSProperties}>
                  {word}
                </span>
              </Fragment>
            );
          })}
        </span>
      ))}
    </Tag>
  );
}
