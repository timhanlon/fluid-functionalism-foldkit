import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Button as KitButton, Checkbox as KitCheckbox, type ButtonElement } from '@effect/ui-kit';
import { PopupVisuals, RowContent } from '../popup';
import type { DropdownItem, Selection } from './index';
import '../../shared/dropdown/styles.css';

export interface PanelProps<Msg> {
  readonly id: string;
  readonly label: string;
  readonly items: readonly DropdownItem[];
  readonly selection: Selection;
  readonly onSelect: (value: string) => Msg;
  readonly itemIcon?: (item: DropdownItem) => View.Content<Msg> | undefined;
  /** Content after the label, such as a submenu chevron. */
  readonly itemTrailing?: (item: DropdownItem) => View.Content<Msg> | undefined;
  /** Parent-owned leading content, beside the row's action rather than in it. */
  readonly itemLeading?: (item: DropdownItem, index: number) => View.Content<Msg> | undefined;
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly size?: 'default' | 'compact';
  readonly className?: string;
  /** Content after the rows, inside the panel (upstream's free children,
   * such as a separator and a switch). */
  readonly footer?: readonly View.Content<Msg>[];
}

/** A static group of Fluid rows: no trigger, popup or menu semantics. */
export function Panel<Msg>(h: Html.H<Msg>, props: PanelProps<Msg>) {
  const children: View.Content<Msg>[] = [];
  let group: string | undefined;
  props.items.forEach((item, index) => {
    if (group !== item.group) {
      if (index > 0)
        children.push(
          h.div.key(`separator-${index}`).class('ff-popup-separator').attr('role', 'separator'),
        );
      const label = item.groupLabel ?? item.group;
      if (label)
        children.push(h.span.key(`heading-${index}`).class('ff-popup-heading').children(label));
      group = item.group;
    }
    const leading = props.itemLeading?.(item, index);
    const checked =
      props.selection.mode === 'single'
        ? props.selection.value === item.value
        : props.selection.mode === 'multiple'
          ? props.selection.values.includes(item.value)
          : undefined;
    const content = (id?: string) => {
      const row = RowContent(h, {
        ...item,
        icon: props.itemIcon?.(item),
        trailing: props.itemTrailing?.(item),
        check: checked !== undefined,
      });
      return id ? h.span.id(id).class('ff-popup-row-content').children(row) : row;
    };
    // The row's action and a leading control are siblings, so leading
    // content never nests interactive elements in a button.
    const row = (action: ButtonElement<Msg>, body: View.Content<Msg>) =>
      leading
        ? h.div
            .key(item.value)
            .class('ff-popup-row', 'ff-dropdown-panel-leading-row')
            .attrs({
              'data-disabled': item.disabled ? '' : undefined,
              'data-selected': checked === undefined ? undefined : String(checked),
            })
            .children(
              action
                .class('ff-dropdown-panel-action')
                .attrs({ 'data-popup-row-control': '', 'aria-label': item.label })
                .children(body),
              h.span.class('ff-popup-row-leading').children(leading),
            )
        : action
            .key(item.value)
            .class('ff-popup-row')
            .attr('aria-label', item.label)
            .children(body);
    if (checked === undefined) {
      children.push(
        row(
          KitButton(h, {
            props: { disabled: item.disabled },
            onPress: props.onSelect(item.value),
          }).attr('tabindex', '0'),
          content(),
        ),
      );
    } else {
      const id = `${props.id}-item-${index}`;
      children.push(
        KitCheckbox(h, {
          key: `${props.id}-${item.value}`,
          props: { checked, disabled: item.disabled },
          onEmit: { Toggled: () => props.onSelect(item.value) },
          view: (checkbox) =>
            row(
              checkbox.root(h.button.attrs({ 'aria-labelledby': `${id}-label`, tabindex: '0' })),
              content(`${id}-label`),
            ),
        }),
      );
    }
  });
  return h.div
    .class('ff-popup', 'ff-dropdown-panel', props.className)
    .attrs({
      role: 'group',
      'aria-label': props.label,
      'data-size': props.size ?? 'default',
      'data-radius': props.radius === 'sharp' ? 'sharp' : 'rounded',
      'data-selection': props.selection.mode,
    })
    .children(
      h.div
        .class('ff-popup-viewport', 'ff-dropdown-panel-viewport')
        .onMount(PopupVisuals({}))
        .children(children, ...(props.footer ?? [])),
    );
}
