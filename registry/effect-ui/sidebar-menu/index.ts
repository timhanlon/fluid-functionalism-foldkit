import * as styles from '../../shared/sidebar-menu/classes';
import { Component, Mount, type View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Button as KitButton } from '@effect/ui-kit';
import { Effect, Schema } from 'effect';
import { mountSidebarMenu } from '../../shared/sidebar-menu/behaviour';

export interface SidebarMenuItem<Msg> {
  readonly value: string;
  readonly label: string;
  readonly icon?: View.Content<Msg>;
  readonly disabled?: boolean;
}
export interface SidebarMenuProps<Msg> {
  readonly label: string;
  readonly groupLabel?: string;
  readonly items: readonly SidebarMenuItem<Msg>[];
  readonly value?: string;
  readonly onSelect: (value: string) => Msg;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly focusRing?: boolean;
  readonly className?: string;
}

export const SidebarMenuBehaviour = Mount.make(
  'SidebarMenuBehaviour',
  { args: { focusRing: Schema.Boolean } },
  (menu: HTMLElement, { focusRing }) =>
    Effect.acquireRelease(
      Effect.sync(() => mountSidebarMenu(menu, focusRing)),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never), Effect.as(Component.noop)),
);

/** A flat list of controlled section buttons. Navigation never selects a row. */
export function SidebarMenu<Msg>(h: Html.H<Msg>, props: SidebarMenuProps<Msg>) {
  const selected = props.items.findIndex((item) => item.value === props.value && !item.disabled);
  const tabStop = selected < 0 ? props.items.findIndex((item) => !item.disabled) : selected;
  return h.div.class(styles.group(props.className)).children(
    props.groupLabel ? h.div.class(styles.groupLabel).children(props.groupLabel) : null,
    h.ul
      .attr('data-slot', 'sidebar-menu')
      .class(styles.menu)
      .attrs({
        'aria-label': props.label,
        'data-size': props.size ?? 'default',
        'data-radius': props.radius ?? 'rounded',
      })
      .onMount(SidebarMenuBehaviour({ focusRing: props.focusRing !== false }))
      .children(
        props.items.map((item, index) =>
          h.li.key(item.value).children(
            KitButton(h, {
              element: h.button
                .attr('data-slot', 'sidebar-menu-button')
                .class(styles.button(props))
                .attrs({
                  tabindex: index === tabStop ? '0' : '-1',
                  'aria-current': item.value === props.value ? 'page' : undefined,
                }),
              props: { disabled: item.disabled },
              onPress: props.onSelect(item.value),
            }).children(
              item.icon
                ? h.span.class(styles.icon(props)).attr('aria-hidden', 'true').children(item.icon)
                : null,
              h.span.class(styles.label).children(item.label),
            ),
          ),
        ),
      ),
  );
}
