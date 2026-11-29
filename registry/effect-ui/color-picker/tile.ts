import * as cpStyle from '../../shared/color-picker/classes';
import type { Html } from '@effect/ui/html';

const checker = {
  backgroundImage:
    'conic-gradient(var(--checker-a) 0 25%, var(--checker-b) 0 50%, var(--checker-a) 0 75%, var(--checker-b) 0)',
  backgroundSize: '8px 8px',
};

export interface TileProps {
  readonly color: string;
  readonly size?: number;
  readonly radius?: 'rounded' | 'pill' | 'sharp';
}

/** Upstream's ColorTile: the color on a layer over an 8px checker, an inset
 * 25% gray hairline so white or near-transparent colors keep an edge. */
export const Tile = <Msg>(h: Html.H<Msg>, props: TileProps) => {
  const size = `${props.size ?? 24}px`;
  return h.span
    .attr('data-slot', 'color-picker-tile')
    .class(cpStyle.tile)
    .attr('data-radius', props.radius ?? 'rounded')
    .style({ width: size, height: size, ...checker })
    .children(
      h.span
        .attr('data-slot', 'color-picker-chip-color')
        .class(cpStyle.chipColor)
        .style({ backgroundColor: props.color }),
    );
};

/** Upstream's ColorSwatch: a clickable tile whose ring (2px gap in the page
 * background, then 2px of accent when selected or 40% gray on hover) stays
 * readable on any color. Chain `.on('click', ...)` for the pick. */
export const Swatch = <Msg>(h: Html.H<Msg>, props: TileProps & { readonly selected?: boolean }) => {
  const size = `${props.size ?? 28}px`;
  return h.button
    .attr('data-slot', 'color-picker-color-swatch')
    .class(cpStyle.colorSwatch)
    .attrs({
      type: 'button',
      'aria-label': `Select color ${props.color}`,
      'data-radius': props.radius ?? 'rounded',
      'data-selected': props.selected ? '' : undefined,
    })
    .style({ width: size, height: size, ...checker })
    .children(
      h.span
        .attr('data-slot', 'color-picker-chip-color')
        .class(cpStyle.chipColor)
        .style({ backgroundColor: props.color }),
    );
};
