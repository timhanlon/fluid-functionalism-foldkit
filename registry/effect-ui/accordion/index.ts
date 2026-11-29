import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { domMount } from '../dom-mount';
import { Icon } from '../icons';
import { mountAccordion } from '../../shared/accordion/behaviour';
import {
  initialExpanded,
  toggleExpanded,
  type Item,
  type Options,
} from '../../shared/accordion/expanded';
import '../../shared/accordion/styles.css';
export { initialExpanded, toggleExpanded, type Item, type Options };

export interface AccordionProps<Msg> extends Options {
  readonly id: string;
  /** The open items, which the caller stores from `toggleExpanded`. */
  readonly expanded: readonly string[];
  readonly onPress: (value: string) => Msg;
  readonly grouped?: boolean;
  readonly highlight?: 'trigger' | 'item';
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly className?: string;
  readonly icons?: string;
  readonly renderContent?: (value: string) => View.Content<Msg>;
}

/** Panel height and fade, hover and arrow keys. */
export const AccordionBehaviour = domMount('AccordionBehaviour', mountAccordion);

/** A controlled accordion: store `expanded` and apply `toggleExpanded` to
 * each press, as Foldkit's Accordion.update did. */
export function Accordion<Msg>(h: Html.H<Msg>, props: AccordionProps<Msg>) {
  const highlight = props.highlight ?? 'item';
  return h.div
    .id(props.id)
    .class('ff-accordion', props.className)
    .attrs({
      'data-size': props.size ?? 'default',
      'data-radius': props.radius ?? 'rounded',
      'data-accordion-highlight': highlight,
      'data-grouped': String(!!props.grouped),
    })
    .onMount(AccordionBehaviour({}))
    .children(
      props.items.map((item: Item) => {
        const open = props.expanded.includes(item.value);
        const state = open ? 'open' : 'closed';
        const triggerId = `${props.id}-trigger-${encodeURIComponent(item.value)}`;
        const panelId = `${props.id}-panel-${encodeURIComponent(item.value)}`;
        const body = props.renderContent ? props.renderContent(item.value) : (item.content ?? '');
        return h.div
          .key(item.value)
          .class('ff-accordion-item')
          .attrs({
            'data-accordion-item': '',
            'data-accordion-highlight': highlight,
            'data-state': state,
          })
          .children(
            h.div.class('ff-accordion-heading').children(
              h.button
                .id(triggerId)
                .class('ff-accordion-trigger')
                .attrs({
                  type: 'button',
                  'aria-expanded': String(open),
                  'aria-controls': panelId,
                  'aria-disabled': String(
                    !!item.disabled ||
                      (open && props.type !== 'multiple' && props.collapsible === false),
                  ),
                  'data-accordion-trigger': item.value,
                  'data-state': state,
                  'data-accordion-hover': '',
                })
                .disabled(!!item.disabled)
                .on('click', props.onPress(item.value))
                .children(
                  h.span
                    .class('ff-accordion-label-grid')
                    .children(
                      h.span
                        .class('ff-accordion-label-ghost')
                        .attr('aria-hidden', 'true')
                        .children(item.label),
                      h.span
                        .class('ff-accordion-label')
                        .attr('data-accordion-label', '')
                        .children(item.label),
                    ),
                  h.span
                    .class('ff-accordion-chevron')
                    .children(
                      Icon<Msg>('chevron-right', props.icons).attr(
                        'stroke-width',
                        open ? '2' : '1.5',
                      ),
                    ),
                ),
            ),
            h.div
              .id(panelId)
              .class('ff-accordion-panel')
              .attrs({
                role: 'region',
                'aria-labelledby': triggerId,
                'data-accordion-panel': '',
                'data-state': state,
              })
              .children(h.div.class('ff-accordion-body').children(body)),
          );
      }),
    );
}
