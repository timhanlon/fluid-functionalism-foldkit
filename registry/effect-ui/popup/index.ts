import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { domMount } from '../dom-mount';
import { KeyCaps } from '../key-cap';
import { path, svg } from '../svg';
import { mountPopup } from '../../shared/popup/behaviour';
import '../../shared/popup/styles.css';

/** Scroll tracks, hover, selection and focus ring on a popup's viewport. */
export const PopupVisuals = domMount('PopupVisuals', mountPopup);

export interface RowContentProps<Msg> {
  readonly label: string;
  readonly destructive?: boolean;
  readonly icon?: View.Content<Msg>;
  readonly leading?: View.Content<Msg>;
  readonly check?: boolean;
  readonly trailing?: View.Content<Msg>;
  readonly shortcut?: string | readonly string[];
}

/** A popup row's content; the enclosing primitive supplies role and state. */
export function RowContent<Msg>(h: Html.H<Msg>, props: RowContentProps<Msg>) {
  return h.span
    .class('ff-popup-row-content')
    .attr('data-destructive', props.destructive ? '' : undefined)
    .children(
      props.leading ? h.span.class('ff-popup-row-leading').children(props.leading) : null,
      props.icon
        ? h.span.class('ff-popup-row-icon').attr('aria-hidden', 'true').children(props.icon)
        : null,
      h.span.class('ff-popup-row-label').children(props.label),
      props.trailing
        ? h.span
            .class('ff-popup-row-icon', 'ff-popup-row-trailing')
            .attr('aria-hidden', 'true')
            .children(props.trailing)
        : null,
      props.check
        ? h.span
            .class('ff-popup-row-check')
            .attr('aria-hidden', 'true')
            .children(
              svg<Msg>()
                .attrs({
                  viewBox: '0 0 24 24',
                  fill: 'none',
                  stroke: 'currentColor',
                  'stroke-width': '2',
                  'stroke-linecap': 'round',
                  'stroke-linejoin': 'round',
                })
                .children(path<Msg>().attrs({ d: 'M4 12L9 17L20 6', pathLength: '1' })),
            )
        : null,
      props.shortcut?.length
        ? KeyCaps(h, { keys: props.shortcut }).attr('aria-hidden', 'true')
        : null,
    );
}
