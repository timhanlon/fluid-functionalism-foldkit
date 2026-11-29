import {
  buildParsed,
  clamp01,
  hslToRgb,
  hsvToRgb,
  oklchToRgb,
  parseColor,
  resolveCssColor,
  rgbToHsl,
  rgbToHsv,
  rgbToOklch,
  type ColorFormat,
  type ParsedColor,
} from './color';
import { channelSpecs, type Channel } from './channels';

/** Upstream's default starting color (the fluid accent). */
export const defaultColor = '#6B97FF';

/** The color a picker holds: HSV and alpha, canonical (H survives S = 0 and
 * V = 0), the sticky OKLCH hue, the format, and the string last emitted. */
export interface ColorState {
  readonly h: number;
  readonly s: number;
  readonly v: number;
  readonly a: number;
  readonly oklchHue: number | null;
  readonly format: ColorFormat;
  readonly lastEmitted: string;
}

export const hsvOf = (value: string) => {
  const parsed = parseColor(value);
  if (!parsed) return { h: 0, s: 1, v: 1, a: 1 };
  const hsv = rgbToHsv(parsed.r, parsed.g, parsed.b);
  return { h: hsv.s === 0 ? 0 : hsv.h, s: hsv.s, v: hsv.v, a: parsed.a };
};

export const parsedOf = (state: Pick<ColorState, 'h' | 's' | 'v' | 'a'>): ParsedColor =>
  buildParsed(state.h, state.s, state.v, state.a);

/** The current color at full opacity: the alpha rail's thumb and opaque end. */
export function solidRgb(state: Pick<ColorState, 'h' | 's' | 'v'>) {
  const { r, g, b } = hsvToRgb(state.h, state.s, state.v);
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
}

/** A controlled value arriving from outside: re-derive HSV unless it is the
 * panel's own emitted string coming back. A gray keeps the held hue. */
export function syncColor<S extends ColorState>(state: S, value: string): S {
  if (value === state.lastEmitted) return state;
  const parsed = parseColor(value);
  if (!parsed) return state;
  // A controlled owner may normalize the emitted string (for example,
  // uppercase hex). Preserve canonical HSV when it echoes the same colour;
  // converting rounded RGB back to HSV on every drag introduces drift.
  if (state.lastEmitted) {
    const emitted = parseColor(state.lastEmitted);
    if (
      emitted &&
      parsed.r === emitted.r &&
      parsed.g === emitted.g &&
      parsed.b === emitted.b &&
      parsed.a === emitted.a
    )
      return state;
    const rgb = hsvToRgb(state.h, state.s, state.v);
    if (
      parsed.r === Math.round(rgb.r) &&
      parsed.g === Math.round(rgb.g) &&
      parsed.b === Math.round(rgb.b) &&
      parsed.a === state.a
    )
      return state;
  }
  const hsv = rgbToHsv(parsed.r, parsed.g, parsed.b);
  return {
    ...state,
    oklchHue: null,
    h: hsv.s === 0 ? state.h : hsv.h,
    s: hsv.s,
    v: hsv.v,
    a: parsed.a,
    lastEmitted: value,
  };
}

/** A new color: the state that holds it, and the value and parsed formats
 * to report. */
export interface Emitted<S> {
  readonly state: S;
  readonly value: string;
  readonly parsed: ParsedColor;
}

/** The write path: merge into HSV, format in the current format, record it
 * as emitted. */
export function emitColor<S extends ColorState>(
  state: S,
  next: Partial<Pick<ColorState, 'h' | 's' | 'v' | 'a'>>,
): Emitted<S> {
  const merged = { ...state, ...next };
  const parsed = parsedOf(merged);
  const value = parsed[merged.format];
  return { state: { ...merged, lastEmitted: value }, value, parsed };
}

/** Switching format re-emits the same color in the new format. */
export function switchColorFormat<S extends ColorState>(state: S, format: ColorFormat): Emitted<S> {
  const parsed = parsedOf(state);
  return {
    state: { ...state, format, lastEmitted: parsed[format] },
    value: parsed[format],
    parsed,
  };
}

/** Hex field, swatches and eyedropper: a whole color. Unreadable strings are
 * dropped; a gray keeps the held hue. */
export function commitColor<S extends ColorState>(state: S, input: string): Emitted<S> | undefined {
  const parsed = resolveCssColor(input);
  if (!parsed) return;
  const hsv = rgbToHsv(parsed.r, parsed.g, parsed.b);
  return emitColor(
    { ...state, oklchHue: null },
    { h: hsv.s === 0 ? state.h : hsv.h, s: hsv.s, v: hsv.v, a: parsed.a },
  );
}

/** Clamp (or wrap, for hues) a typed number to its field. */
export function boundChannel(spec: (typeof channelSpecs)[keyof typeof channelSpecs], n: number) {
  if (spec.wrap) {
    if (n < spec.min || n > spec.max) {
      const range = spec.max - spec.min;
      return ((((n - spec.min) % range) + range) % range) + spec.min;
    }
    return n;
  }
  return Math.min(spec.max, Math.max(spec.min, n));
}

const toRgbHsv = (rgb: { r: number; g: number; b: number }, heldHue: number) => {
  const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
  return { h: hsv.s === 0 ? heldHue : hsv.h, s: hsv.s, v: hsv.v };
};

/** A channel field's committed text. Unreadable text is dropped. */
export function commitChannel<S extends ColorState>(
  state: S,
  channel: Channel,
  raw: string,
): Emitted<S> | undefined {
  if (channel === 'hex') return commitColor(state, raw.startsWith('#') ? raw : `#${raw}`);
  const spec = channelSpecs[channel];
  const typed = parseFloat(raw.replace('%', ''));
  if (Number.isNaN(typed)) return;
  const bounded = boundChannel(spec, typed);
  const n =
    spec.decimals === undefined ? Math.round(bounded) : Number(bounded.toFixed(spec.decimals));
  const p = parsedOf(state);
  switch (channel) {
    case 'r':
    case 'g':
    case 'b':
      return emitColor(
        { ...state, oklchHue: null },
        toRgbHsv(
          {
            r: channel === 'r' ? n : p.r,
            g: channel === 'g' ? n : p.g,
            b: channel === 'b' ? n : p.b,
          },
          state.h,
        ),
      );
    case 'hSL':
    case 'sSL':
    case 'lSL': {
      const hsl = rgbToHsl(p.r, p.g, p.b);
      const h = channel === 'hSL' ? n : hsl.h;
      const rgb = hslToRgb(
        h,
        clamp01(channel === 'sSL' ? n / 100 : hsl.s),
        clamp01(channel === 'lSL' ? n / 100 : hsl.l),
      );
      // On a gray, a typed HSL hue still becomes the held HSV hue.
      return emitColor(channel === 'hSL' ? { ...state, oklchHue: null } : state, toRgbHsv(rgb, h));
    }
    case 'L':
    case 'C':
    case 'H': {
      const current = rgbToOklch(p.r, p.g, p.b);
      const L = channel === 'L' ? n / 100 : current.L;
      const C = channel === 'C' ? n : current.C;
      const H = channel === 'H' ? n : (state.oklchHue ?? current.H);
      // Any OKLCH edit makes H sticky.
      return emitColor(
        { ...state, oklchHue: H },
        toRgbHsv(oklchToRgb(clamp01(L), Math.max(0, C), H), state.h),
      );
    }
    case 'alphaPercent':
      return emitColor(state, { a: clamp01(n / 100) });
  }
}
