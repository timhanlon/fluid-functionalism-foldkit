import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { domMount } from '../dom-mount';
import { mountScrollArea } from '../../shared/scroll-area/behaviour';
import '../../shared/scroll-area/styles.css';

export interface ScrollAreaProps<Msg, C extends View.Children<Msg>> {
  readonly children: C;
  readonly orientation?: 'vertical' | 'horizontal' | 'both';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly label?: string;
  readonly className?: string;
  readonly viewportClassName?: string;
  /** False keeps the viewport out of the Tab order, for lists whose focus
   * stays in a field (a command menu's rows). Defaults to true. */
  readonly viewportFocusable?: boolean;
  readonly style?: string;
}

/** Native scrolling with Fluid's tracks projected over it. */
export const ScrollTracks = domMount('ScrollTracks', (root: HTMLElement) => mountScrollArea(root));

type Decoration = Omit<ScrollAreaProps<never, []>, 'children'>;

/** The root, viewport and tracks, for a caller that supplies its own native
 * viewport (Table's surface, for example). */
export function ScrollAreaDecoration<Msg>(h: Html.H<Msg>, props: Decoration) {
  const orientation = props.orientation ?? 'vertical';
  const bar = (axis: 'vertical' | 'horizontal') =>
    h.div
      .key(axis)
      .class('ff-scrollbar')
      .attrs({
        'data-slot': 'scroll-area-scrollbar',
        'data-orientation': axis,
        'aria-hidden': 'true',
      })
      .children(h.div.class('ff-scroll-thumb').attr('data-slot', 'scroll-area-thumb'));
  return {
    root: h.div
      .class('ff-scroll-area', props.className)
      .attrs({
        'data-slot': 'scroll-area',
        'data-scroll-orientation': orientation,
        'data-radius': props.radius ?? 'rounded',
        style: props.style,
      })
      .onMount(ScrollTracks({})),
    viewport: h.div
      .class('ff-scroll-viewport', 'base-ui-disable-scrollbar', props.viewportClassName)
      .attrs({
        'data-slot': 'scroll-area-viewport',
        tabindex: props.viewportFocusable === false ? '-1' : '0',
        role: props.viewportFocusable === false || !props.label ? undefined : 'region',
        'aria-label': props.label,
      }),
    tracks: [
      orientation !== 'horizontal' ? bar('vertical') : null,
      orientation !== 'vertical' ? bar('horizontal') : null,
    ],
  };
}

export function ScrollArea<Msg, C extends View.Children<Msg>>(
  h: Html.H<Msg>,
  props: ScrollAreaProps<Msg, C>,
) {
  const parts = ScrollAreaDecoration(h, props);
  return parts.root.children(
    parts.viewport.children(h.div.class('ff-scroll-content').children(props.children)),
    ...parts.tracks,
  );
}
