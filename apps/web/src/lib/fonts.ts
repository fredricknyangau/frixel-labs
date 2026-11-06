import { Caveat, Inter, Instrument_Serif, JetBrains_Mono, Kalam } from "next/font/google";

/** Fonts shared by both root layouts (the company site and the Academy). */
export const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

// Display accent only (italic second line of marketing headings). Approved 2026-11-06;
// explicit exception recorded in .claude/rules/frontend.md. NEVER used in /learn.
export const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
});

export const jetbrainsMono = JetBrains_Mono({ variable: "--font-jetbrains-mono", subsets: ["latin"], display: "swap" });

export const fontVariables = `${inter.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`;

// Academy handwriting fonts: Academy layout ONLY (approved exception, .claude/rules/frontend.md).
// Kalam = lesson body and quiz text; Caveat = titles, margin notes, sticky notes, journal.
export const kalam = Kalam({ variable: "--font-kalam", subsets: ["latin"], weight: ["400", "700"], display: "swap" });
export const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: ["500", "700"], display: "swap" });
export const academyFontVariables = `${fontVariables} ${kalam.variable} ${caveat.variable}`;
