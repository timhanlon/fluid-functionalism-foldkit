import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { colors, type Color } from '../../shared/badge/colors';
import '../../shared/badge/styles.css';
export { colors, type Color };

export type Size = 'default' | 'compact' | 'sm' | 'md' | 'lg';
export interface BadgeProps<Msg, C extends View.Children<Msg>> {
  readonly children: C;
  readonly color?: Color;
  readonly variant?: 'solid' | 'dot' | 'ghost';
  readonly size?: Size;
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly className?: string;
}

export function Badge<Msg, C extends View.Children<Msg>>(
  h: Html.H<Msg>,
  props: BadgeProps<Msg, C>,
) {
  const color = props.color ?? 'gray';
  const variant = props.variant ?? 'solid';
  const size = props.size === 'sm' || props.size === 'compact' ? 'compact' : 'default';
  return h.span
    .class('ff-badge', props.className)
    .attrs({
      'data-size': size,
      'data-radius': props.radius ?? 'rounded',
      'data-variant': variant,
      'data-color': color,
    })
    .style({ '--badge-color': colors[color] })
    .children(
      variant === 'dot' || variant === 'ghost'
        ? h.span.class('ff-badge-dot').attr('aria-hidden', 'true')
        : null,
      h.span.class('ff-badge-label').children(props.children),
    );
}
