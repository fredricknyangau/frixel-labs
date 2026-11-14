import type { ReactNode } from "react";

/** A ruled notebook page with the red margin line. Colours come from the .study theme tokens (cream or graph). */
export function Paper({ children, className = "", as: Tag = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "article" | "div" } & React.HTMLAttributes<HTMLElement>) {
  return <Tag className={`paper paper-ruled paper-margin py-7 pr-5 sm:pr-10 ${className}`} {...rest}>{children}</Tag>;
}
export const Eyebrow = ({ children }: { children: ReactNode }) => <p className="fx-mono-label uppercase" style={{ color: "var(--ink-soft)" }}>{children}</p>;
/** The one handwritten page-title size on paper (Plan, Welcome, Journal, Start here, Method board). */
export const HAND_TITLE = "hand text-[2.4rem] font-bold sm:text-5xl";
export const HandTitle = ({ children, id, as: H = "h1" }: { children: ReactNode; id?: string; /** `h2` when a page header already holds the h1 (the dashboard tabs). */ as?: "h1" | "h2" }) => <H id={id} className={`${HAND_TITLE} mb-3 mt-1 leading-none`} style={{ color: "var(--ink)" }}>{children}</H>;
/** A note in the margin ink colour, slightly rotated (decorative rotation only). */
export const HandNote = ({ children }: { children: ReactNode }) => <p className="hand text-2xl leading-tight" style={{ color: "var(--note)", transform: "rotate(-1.5deg)" }}>{children}</p>;
