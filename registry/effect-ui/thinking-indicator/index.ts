import type { Html } from '@effect/ui/html';
import { domMount } from '../dom-mount';
import { path, svg } from '../svg';
import { mountThinkingIndicator } from '../../shared/thinking-indicator/behaviour';
import { circleA, words } from '../../shared/thinking-indicator/data';
import '../../shared/thinking-indicator/styles.css';

export interface ThinkingIndicatorProps {
  readonly showIcon?: boolean;
  readonly size?: 'default' | 'compact';
}

export const ThinkingMotion = domMount('ThinkingMotion', mountThinkingIndicator);

/** All cycling visuals are aria-hidden: the status announces Thinking… once. */
export function ThinkingIndicator<Msg>(h: Html.H<Msg>, props: ThinkingIndicatorProps = {}) {
  const compact = props.size === 'compact';
  return h.div
    .class('ff-thinking-indicator')
    .attrs({ role: 'status', 'data-size': props.size ?? 'default' })
    .onMount(ThinkingMotion({}))
    .children(
      h.span.class('sr-only').children('Thinking…'),
      props.showIcon === false
        ? null
        : svg<Msg>()
            .class('ff-thinking-glyph')
            .attrs({
              width: compact ? '18' : '20',
              height: compact ? '18' : '20',
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: 'currentColor',
              'stroke-width': '1.5',
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
              'aria-hidden': 'true',
            })
            .children(path<Msg>().attr('d', circleA)),
      h.span
        .class('ff-thinking-labels')
        .attr('aria-hidden', 'true')
        .children(
          h.span.class('ff-thinking-reserve', 'ff-thinking-shimmer').children('Moonwalking'),
          h.span.class('ff-thinking-current', 'ff-thinking-shimmer').children(words[0]),
        ),
    );
}
