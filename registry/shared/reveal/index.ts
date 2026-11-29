export type RevealPreset = 'landing' | 'product';

export const revealClass = (preset: RevealPreset, subtle = false) =>
  preset === 'landing'
    ? subtle
      ? 'reveal-landing-subtle'
      : 'reveal-landing'
    : subtle
      ? 'reveal-product-subtle'
      : 'reveal-product';

export const revealScroll = 'reveal-scroll';
export const revealItems = 'reveal-items';
export const revealSwap = 'reveal-swap';
