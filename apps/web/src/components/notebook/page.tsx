import type { ElementType, ReactNode, Ref } from "react";

/**
 * The one note surface of the Academy: ruled paper, a red margin line, a spiral binding and an optional Date line. Journal, Plan,
 * Welcome, Start here, the public portfolio, the lesson sheet, guides, the capstone writing areas and the landing mock are all
 * this component. Styles live under `.notebook-page` in `globals.css`.
 *
 * Two elements, on purpose. The inner page is what the lesson reader refs, clones for its page turn and animates with `.leaf-*`.
 * The outer `.np-stage` carries the one-shot opening animation (it swings open from the spine when the page first mounts), so
 * the animation never replays on a page turn or on a clone. It does not replay on re-render either: keep this element mounted
 * (no changing `key`) for as long as the page is on screen.
 *
 * Colour comes from the page roles (`--page-text`, `--page-text-2`, `--page-line`, `--page-field`, `--page-field-border`,
 * `--page-error`, `--page-accent-text`). Content on the page uses those, or the legacy `--ink`/`--ink-soft`/`--paper`/`--card`/
 * `--note` tokens, which are aliases of them inside the page. Never the dark-theme utilities (`text-text-secondary` and friends).
 */
export function NotebookPage({
  as: Tag = "div",
  dateLine,
  binding = true,
  animate = true,
  className = "",
  stageClassName = "",
  ref,
  children,
  ...rest
}: {
  as?: ElementType;
  /** The Date line at the top of the page (lesson sheet). */
  dateLine?: ReactNode;
  /** The spiral binding (notebook mode only; Plain reading never draws it). */
  binding?: boolean;
  /** The opening animation, once, on first mount. Off for static uses such as the marketing mock. */
  animate?: boolean;
  className?: string;
  /** Classes for the outer stage (spacing between pages, for example). */
  stageClassName?: string;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, "className">) {
  return (
    <div className={`np-stage ${stageClassName}`} data-animate={animate ? "true" : "false"}>
      <Tag ref={ref} className={`notebook-page ${className}`} data-binding={binding ? "true" : "false"} {...rest}>
        {binding && <span aria-hidden="true" className="np-binding" />}
        {dateLine && <div className="date-line">{dateLine}</div>}
        {children}
      </Tag>
    </div>
  );
}
