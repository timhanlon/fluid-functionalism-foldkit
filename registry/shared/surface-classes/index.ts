/**
 * Static lookup tables for surface tokens.
 *
 * Tailwind v4's static scanner only generates utility classes for literal
 * strings it sees in source. Template-literal class names like
 * `bg-surface-${level}` are invisible to the scanner, so the matching
 * utility never gets generated and the background renders transparent.
 *
 * Each entry below contains the literal class name, which is enough for
 * Tailwind to detect and emit the utility.
 */

export const SURFACE_BG: Record<number, string> = {
  1: 'bg-surface-1',
  2: 'bg-surface-2',
  3: 'bg-surface-3',
  4: 'bg-surface-4',
  5: 'bg-surface-5',
  6: 'bg-surface-6',
  7: 'bg-surface-7',
  8: 'bg-surface-8',
};

const SURFACE_VAR: Record<number, string> = {
  1: '[--surface:var(--surface-1)]',
  2: '[--surface:var(--surface-2)]',
  3: '[--surface:var(--surface-3)]',
  4: '[--surface:var(--surface-4)]',
  5: '[--surface:var(--surface-5)]',
  6: '[--surface:var(--surface-6)]',
  7: '[--surface:var(--surface-7)]',
  8: '[--surface:var(--surface-8)]',
};

export const SURFACE_SHADOW: Record<number, string> = {
  1: 'shadow-surface-1',
  2: 'shadow-surface-2',
  3: 'shadow-surface-3',
  4: 'shadow-surface-4',
  5: 'shadow-surface-5',
  6: 'shadow-surface-6',
  7: 'shadow-surface-7',
  8: 'shadow-surface-8',
};

export const SURFACE_HOVER_BG: Record<number, string> = {
  1: 'hover:bg-surface-1',
  2: 'hover:bg-surface-2',
  3: 'hover:bg-surface-3',
  4: 'hover:bg-surface-4',
  5: 'hover:bg-surface-5',
  6: 'hover:bg-surface-6',
  7: 'hover:bg-surface-7',
  8: 'hover:bg-surface-8',
};

export const SURFACE_HOVER_SHADOW: Record<number, string> = {
  1: 'hover:shadow-surface-1',
  2: 'hover:shadow-surface-2',
  3: 'hover:shadow-surface-3',
  4: 'hover:shadow-surface-4',
  5: 'hover:shadow-surface-5',
  6: 'hover:shadow-surface-6',
  7: 'hover:shadow-surface-7',
  8: 'hover:shadow-surface-8',
};

export function surfaceClasses(bgLevel: number, shadowLevel: number = bgLevel): string {
  // Round after clamping so a fractional level can't index out of the lookup
  // tables (which would render "undefined undefined").
  const bg = Math.round(Math.max(1, Math.min(8, bgLevel)));
  const shadow = Math.round(Math.max(1, Math.min(8, shadowLevel)));
  return `${SURFACE_BG[bg]} ${SURFACE_SHADOW[shadow]}`;
}

/** The level as `--surface`, for the element that paints it. Descendants with
 *  an opaque fill of their own (a data table's pinned cells, for one) read it
 *  to match the surface they sit on. */
export function surfaceVariable(level: number): string {
  return SURFACE_VAR[Math.round(Math.max(1, Math.min(8, level)))]!;
}

/** The hover half of `surfaceClasses`: the level a surface rises to while the
 *  pointer is on it. Same literal-lookup reason as above — `hover:bg-surface-`
 *  plus a template expression generates nothing. */
export function surfaceHoverClasses(bgLevel: number, shadowLevel: number = bgLevel): string {
  const bg = Math.round(Math.max(1, Math.min(8, bgLevel)));
  const shadow = Math.round(Math.max(1, Math.min(8, shadowLevel)));
  return `${SURFACE_HOVER_BG[bg]} ${SURFACE_HOVER_SHADOW[shadow]}`;
}
