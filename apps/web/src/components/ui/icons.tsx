import type { ReactNode } from "react";

/**
 * The one set of small icons. 16x16 viewBox, `currentColor`, 1.5px round strokes, decorative (`aria-hidden`).
 * The meaning always sits in real text beside the icon. Never draw an icon with an emoji or a Unicode glyph:
 * those are rendered by the operating system and ignore the theme's colour and stroke weight.
 */
export type IconProps = { size?: number; className?: string };

function Svg({ size = 14, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className ?? ""}`}>
      {children}
    </svg>
  );
}

export const LockIcon = (p: IconProps) => <Svg {...p}><rect x="3.5" y="7" width="9" height="6.5" rx="1.2" /><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" /></Svg>;
export const CheckIcon = (p: IconProps) => <Svg {...p}><path d="M3.5 8.5l3 3 6-7" /></Svg>;
export const CrossIcon = (p: IconProps) => <Svg {...p}><path d="M4 4l8 8M12 4l-8 8" /></Svg>;
export const PencilIcon = (p: IconProps) => <Svg {...p}><path d="M10.5 3.5l2 2L6 12l-3 1 1-3z" /><path d="M9 5l2 2" /></Svg>;
/** A filled circle: "you are here". */
export const DotIcon = (p: IconProps) => <Svg {...p}><circle cx="8" cy="8" r="3.5" fill="currentColor" stroke="none" /></Svg>;
export const ArrowRightIcon = (p: IconProps) => <Svg {...p}><path d="M3 8h10M9 4l4 4-4 4" /></Svg>;
export const ArrowLeftIcon = (p: IconProps) => <Svg {...p}><path d="M13 8H3M7 4L3 8l4 4" /></Svg>;
export const PlayIcon = (p: IconProps) => <Svg {...p}><path d="M5 3.5v9l7-4.5z" fill="currentColor" /></Svg>;
export const StopIcon = (p: IconProps) => <Svg {...p}><rect x="4" y="4" width="8" height="8" rx="1" fill="currentColor" /></Svg>;
