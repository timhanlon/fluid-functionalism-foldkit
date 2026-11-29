import * as styles from '../../shared/sidebar-menu/classes';
import { defineSilentMountWithArgs } from '../silent-mount';
import { Button } from '@foldkit/ui';
import { Effect, Schema } from 'effect';
import { Mount } from 'foldkit';
import type { Html, HtmlBuilder } from 'foldkit/html';
import { mountSidebarMenu } from '../../shared/sidebar-menu/behaviour';

const Mounted = defineSilentMountWithArgs('SidebarMenu.Mount', {
  args: { focusRing: Schema.Boolean },
  execute: ({ element, focusRing }) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        element instanceof HTMLElement ? mountSidebarMenu(element, focusRing) : () => {},
      ),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
export interface Item {
  readonly value: string;
  readonly label: string;
  readonly icon?: Html;
  readonly disabled?: boolean;
}
export interface Props<Message> {
  readonly label: string;
  readonly groupLabel?: string;
  readonly items: readonly Item[];
  readonly value?: string;
  readonly onSelect: (value: string) => Message;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly focusRing?: boolean;
  readonly className?: string;
}
/** A flat list of controlled section buttons. Navigation never selects a row. */
export function view<Message>(props: Props<Message>, h: HtmlBuilder<Message>): Html {
  const selected = props.items.findIndex((item) => item.value === props.value && !item.disabled);
  const tabStop = selected < 0 ? props.items.findIndex((item) => !item.disabled) : selected;
  return h.div(
    [h.Class(styles.group(props.className))],
    [
      props.groupLabel ? h.div([h.Class(styles.groupLabel)], [props.groupLabel]) : null,
      h.ul(
        [
          h.DataAttribute('slot', 'sidebar-menu'),
          h.Class(styles.menu),
          h.AriaLabel(props.label),
          h.DataAttribute('size', props.size ?? 'default'),
          h.DataAttribute('radius', props.radius ?? 'rounded'),
          h.OnMount(Mounted({ focusRing: props.focusRing !== false })),
        ],
        props.items.map((item, index) =>
          h.li(
            [],
            [
              Button.view(
                {
                  isDisabled: item.disabled,
                  onClick: props.onSelect(item.value),
                  toView: ({ button }) =>
                    h.button(
                      [
                        ...button,
                        h.DataAttribute('slot', 'sidebar-menu-button'),
                        h.Class(styles.button(props)),
                        h.Tabindex(index === tabStop ? 0 : -1),
                        ...(item.value === props.value
                          ? [h.Attribute('aria-current', 'page')]
                          : []),
                      ],
                      [
                        item.icon
                          ? h.span([h.Class(styles.icon(props)), h.AriaHidden(true)], [item.icon])
                          : null,
                        h.span([h.Class(styles.label)], [item.label]),
                      ],
                    ),
                },
                h,
              ),
            ],
          ),
        ),
      ),
    ],
  );
}
