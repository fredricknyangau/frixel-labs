import { Inter, JetBrains_Mono } from "next/font/google";

// Frixel's approved pairing: Inter for UI, JetBrains Mono for IDs and timestamps. No other typeface.
export const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
export const jetbrainsMono = JetBrains_Mono({ variable: "--font-jetbrains-mono", subsets: ["latin"], display: "swap" });
export const fontVariables = `${inter.variable} ${jetbrainsMono.variable}`;
