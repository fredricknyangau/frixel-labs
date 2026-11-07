import type { ReactNode } from "react";

/** A ruled notebook page with the red margin line. Colours come from the .study theme tokens (cream or graph). */
export function Paper({ children, className = "", as: Tag = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "article" | "div" } & React.HTMLAttributes<HTMLElement>) {
  return <Tag className={`paper paper-ruled paper-margin py-7 pr-5 sm:pr-10 ${className}`} {...rest}>{children}</Tag>;
}
export const Eyebrow = ({ children }: { children: ReactNode }) => <p className="font-mono text-xs uppercase" style={{ color: "var(--ink-soft)" }}>{children}</p>;
export const HandTitle = ({ children, id }: { children: ReactNode; id?: string }) => <h1 id={id} className="hand mb-3 mt-1 text-[2.4rem] font-bold leading-none sm:text-5xl" style={{ color: "var(--ink)" }}>{children}</h1>;
/** A note in the margin ink colour, slightly rotated (decorative rotation only). */
export const HandNote = ({ children }: { children: ReactNode }) => <p className="hand text-2xl leading-tight" style={{ color: "#C6F115", transform: "rotate(-1.5deg)" }}>{children}</p>;
