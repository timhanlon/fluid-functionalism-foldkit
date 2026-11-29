export const channels = [
  'hex',
  'r',
  'g',
  'b',
  'hSL',
  'sSL',
  'lSL',
  'L',
  'C',
  'H',
  'alphaPercent',
] as const;
export type Channel = (typeof channels)[number];

/** Each channel field's bounds and steps, as upstream's ColorInputsRow. */
export interface ChannelSpec {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly shiftStep: number;
  readonly decimals?: number;
  readonly percent?: boolean;
  readonly wrap?: boolean;
}
const byte = { min: 0, max: 255, step: 1, shiftStep: 10 },
  percent = { min: 0, max: 100, step: 1, shiftStep: 10 },
  angle = { min: 0, max: 360, step: 1, shiftStep: 10, wrap: true };
export const channelSpecs: Record<Exclude<Channel, 'hex'>, ChannelSpec> = {
  r: byte,
  g: byte,
  b: byte,
  hSL: angle,
  sSL: percent,
  lSL: percent,
  L: percent,
  C: { min: 0, max: 0.4, step: 0.01, shiftStep: 0.1, decimals: 2 },
  H: angle,
  alphaPercent: { ...percent, percent: true },
};
