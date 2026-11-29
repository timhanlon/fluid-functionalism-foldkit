import { icon } from '../icons';
import { Submodel } from 'foldkit';
import type { Html } from 'foldkit/html';
import { Message, type Model, type Options } from './state';
import { AccordionRuntime } from './runtime';
import * as classes from '../../shared/accordion/classes';

export interface Props extends Options {
  readonly id: string;
  readonly grouped?: boolean;
  readonly highlight?: 'trigger' | 'item';
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly className?: string;
  readonly icons?: string;
  readonly renderContent?: (value: string) => Html;
}
export const view = Submodel.defineView<Model, Message, Props>((model, props, h) => {
  const highlight = props.highlight ?? 'item';
  return h.div(
    [
      h.Id(props.id),
      h.Class(classes.root(props)),
      h.DataAttribute('slot', 'accordion'),
      h.DataAttribute('size', props.size ?? 'default'),
      h.DataAttribute('radius', props.radius ?? 'rounded'),
      h.DataAttribute('accordion-highlight', highlight),
      h.DataAttribute('grouped', String(!!props.grouped)),
      h.OnMount(AccordionRuntime()),
    ],
    props.items.map((item) => {
      const open = model.expanded.includes(item.value),
        state = open ? 'open' : 'closed';
      const triggerId = `${props.id}-trigger-${encodeURIComponent(item.value)}`,
        panelId = `${props.id}-panel-${encodeURIComponent(item.value)}`;
      const body = props.renderContent ? props.renderContent(item.value) : (item.content ?? '');
      return h.div(
        [
          h.Key(item.value),
          h.Class(classes.item(props)),
          h.DataAttribute('slot', 'accordion-item'),
          h.DataAttribute('accordion-item', ''),
          h.DataAttribute('accordion-highlight', highlight),
          h.DataAttribute('state', state),
        ],
        [
          !props.grouped && highlight === 'item'
            ? h.div([h.Class(classes.overlay(props, open)), h.AriaHidden(true)], [])
            : null,
          h.div(
            [h.Class(classes.heading), h.DataAttribute('slot', 'accordion-heading')],
            [
              h.button(
                [
                  h.Type('button'),
                  h.Id(triggerId),
                  h.Class(classes.trigger(props)),
                  h.DataAttribute('slot', 'accordion-trigger'),
                  h.Disabled(!!item.disabled),
                  h.Attribute('aria-expanded', String(open)),
                  h.Attribute('aria-controls', panelId),
                  h.Attribute(
                    'aria-disabled',
                    String(
                      !!item.disabled ||
                        (open && props.type !== 'multiple' && props.collapsible === false),
                    ),
                  ),
                  h.DataAttribute('accordion-trigger', item.value),
                  h.DataAttribute('state', state),
                  h.DataAttribute('accordion-hover', ''),
                  h.OnClick(Message.ItemPressed({ value: item.value })),
                ],
                [
                  h.span(
                    [
                      h.Class(classes.labelGrid(props)),
                      h.DataAttribute('slot', 'accordion-label-grid'),
                    ],
                    [
                      h.span(
                        [
                          h.Class(classes.ghost),
                          h.DataAttribute('slot', 'accordion-label-ghost'),
                          h.Style({ 'font-variation-settings': classes.semibold }),
                          h.AriaHidden(true),
                        ],
                        [item.label],
                      ),
                      h.span(
                        [
                          h.Class(classes.label(open)),
                          h.DataAttribute('slot', 'accordion-label'),
                          h.Style({
                            'font-variation-settings': open ? classes.semibold : classes.normal,
                          }),
                          h.DataAttribute('accordion-label', ''),
                        ],
                        [item.label],
                      ),
                    ],
                  ),
                  h.span(
                    [
                      h.Class(classes.chevron(props, open)),
                      h.DataAttribute('slot', 'accordion-chevron'),
                    ],
                    [
                      icon('chevron-right', props.icons, h, {
                        attributes: [h.Attribute('stroke-width', open ? '2' : '1.5')],
                      }),
                    ],
                  ),
                ],
              ),
            ],
          ),
          h.div(
            [
              h.Id(panelId),
              h.Role('region'),
              h.Attribute('aria-labelledby', triggerId),
              h.Class(classes.panel),
              h.DataAttribute('slot', 'accordion-panel'),
              h.DataAttribute('accordion-panel', ''),
              h.DataAttribute('state', state),
            ],
            [
              h.div(
                [h.Class(classes.body(props)), h.DataAttribute('slot', 'accordion-body')],
                [body],
              ),
            ],
          ),
        ],
      );
    }),
  );
});
