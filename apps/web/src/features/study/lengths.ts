/** The API's bounds and one-tap presets (ADR-0024). The API is the authority; these only shape the controls. */
export const FOCUS = { min: 5, max: 120, presets: [12, 25, 50] as const };
export const BREAK = { min: 1, max: 30, presets: [3, 5, 10] as const };
export const SESSION = { min: 5, max: 240, presets: [25, 50, 75] as const };
export const WEEKLY = { min: 1, max: 28 };
export type Range = { min: number; max: number; presets?: readonly number[] };
