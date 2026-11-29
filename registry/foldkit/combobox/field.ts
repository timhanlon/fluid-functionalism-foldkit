import * as styles from '../../shared/combobox/classes';
import * as popupStyle from '../../shared/popup/classes';
import { weightClass } from '../../shared/icons/classes';
import { Combobox as Primitive } from '@foldkit/ui';
import { Option } from 'effect';
import { Mount } from 'foldkit';
import { childAttributes, type Html, type HtmlBuilder } from 'foldkit/html';
import { icon } from '../icons';
import { Mounted, rowContent } from '../popup';
import type { Filter } from '../../shared/combobox/filter';
import {
  itemLabel,
  itemValue,
  itemDisabled,
  type Item as SharedItem,
} from '../../shared/combobox/item';
/** Foldkit's item: its icon is Foldkit `Html`. */
export interface Item extends SharedItem<Html> {}
export type ItemData = string | Item;
export interface CommonProps<Data extends ItemData = ItemData> {
  readonly items: readonly Data[];
  /** Filter the item dataset passed to the primitive view. */
  readonly filter?: Filter<Data>;
  readonly inputValue?: string;
  readonly label: string;
  readonly placeholder?: string;
  readonly emptyLabel?: string;
  readonly icon?: Html;
  readonly clearable?: boolean;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly error?: string;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly icons?: string;
  readonly variant?: 'bordered' | 'borderless';
  readonly name?: string;
  readonly creatable?: boolean;
  readonly createLabel?: (query: string) => string;
  readonly createIcon?: Html;
}

export interface FieldState {
  readonly combo: Primitive.Model;
  readonly display: string;
  readonly resting: string;
  readonly hasSelection: boolean;
  readonly multiple?: boolean;
}
export function fieldInputs<Message, Data extends ItemData>(
  state: FieldState,
  props: CommonProps<Data>,
  rows: readonly ItemData[],
  h: HtmlBuilder<Message>,
  actions: {
    readonly behavior: (message: Primitive.Message) => Message;
    readonly clear: Message;
    readonly focus: Message;
  },
): Primitive.BaseViewInputsCommon<string> {
  const glyph = (path: string) =>
    h.svg(
      [
        h.ViewBox('0 0 24 24'),
        h.Fill('none'),
        h.Stroke('currentColor'),
        h.StrokeWidth('2'),
        h.StrokeLinecap('round'),
        h.StrokeLinejoin('round'),
        h.AriaHidden(true),
      ],
      [h.path([h.D(path)], [])],
    );
  return {
    items: rows.map(itemValue),
    restingInputValue: state.resting,
    itemToValue: (value) => value,
    itemToDisplayText: (value) =>
      itemLabel(rows.find((item) => itemValue(item) === value) ?? value),
    isItemDisabled: (value) =>
      itemDisabled(rows.find((item) => itemValue(item) === value) ?? value),
    isDisabled: props.disabled,
    isReadOnly: props.readOnly,
    isInvalid: !!props.error,
    ariaLabel: props.label,
    openOnFocus: false,
    formName: props.name,
    anchor: { placement: 'bottom-start', gap: 6, padding: 8, portal: true },
    className: styles.root,
    attributes: childAttributes([
      h.DataAttribute('slot', 'combobox'),
      h.DataAttribute('size', props.size ?? 'default'),
      h.DataAttribute('radius', props.radius ?? 'rounded'),
      h.DataAttribute('variant', props.variant ?? 'bordered'),
      h.DataAttribute('multiple', String(!!state.multiple)),
    ]),
    inputWrapperClassName: styles.wrapper(props, !!state.multiple),
    inputWrapperAttributes: childAttributes([
      h.DataAttribute('slot', 'combobox-input-wrapper'),
      ...(props.disabled ? [h.DataAttribute('disabled', '')] : []),
      h.OnPointerDown((_kind, button, _sx, _sy, _time, _cx, _cy, _id, target) =>
        button === 0 &&
        !props.disabled &&
        target instanceof Element &&
        !target.closest('input,button,[data-combobox-chip]')
          ? Option.some(actions.focus)
          : Option.none(),
      ),
    ]),
    inputClassName: styles.input(props, !!state.multiple),
    inputPlaceholder: props.placeholder ?? 'Search…',
    inputAttributes: childAttributes([
      h.DataAttribute('slot', 'combobox-input'),
      h.Disabled(!!props.disabled),
      ...(!state.combo.isOpen && !props.disabled && !props.readOnly
        ? [
            h.OnClick(
              actions.behavior(Primitive.Message.Opened({ maybeActiveItemIndex: Option.none() })),
            ),
          ]
        : []),
      ...(props.error ? [h.AriaDescribedBy(`${state.combo.id}-error`)] : []),
    ]),
    renderInputPrefix: () =>
      h.span(
        [h.Class('contents')],
        [
          props.icon
            ? h.span(
                [
                  h.Class(styles.icon(props, !!state.multiple)),
                  h.DataAttribute('slot', 'combobox-icon'),
                  h.AriaHidden(true),
                ],
                [props.icon],
              )
            : null,
        ],
      ),
    renderInputSuffix: () =>
      props.clearable
        ? h.span(
            [h.Class(styles.clearSlot(props)), h.DataAttribute('slot', 'combobox-clear-slot')],
            [
              h.button(
                [
                  h.Type('button'),
                  h.Class(styles.clear(props)),
                  h.DataAttribute('slot', 'combobox-clear'),
                  h.AriaLabel('Clear'),
                  h.Hidden(!state.display && !state.hasSelection),
                  h.Disabled(!!props.disabled || !!props.readOnly),
                  h.OnClick(actions.clear),
                  h.OnMount(
                    Mount.mapMessage(Primitive.AttachComboboxPreventBlur(), (message) =>
                      actions.behavior(message),
                    ),
                  ),
                ],
                [icon('x', props.icons, h)],
              ),
            ],
          )
        : null,
    buttonContent: glyph('m6 9 6 6 6-6'),
    buttonClassName: `${styles.toggle(props)} ${weightClass.regular}`,
    buttonAttributes: childAttributes([
      h.DataAttribute('slot', 'combobox-toggle'),
      h.AriaLabel('Open'),
      h.Disabled(!!props.disabled),
    ]),
    backdropClassName: popupStyle.shield,
    backdropAttributes: childAttributes([
      h.DataAttribute('popup-backdrop', ''),
      h.AriaHidden(true),
      h.DataAttribute('slot', 'popup-shield'),
      h.DataAttribute('shield-for', `${state.combo.id}-items`),
      h.DataAttribute('shield-anchor', `${state.combo.id}-input-wrapper`),
    ]),
    itemsClassName: `${popupStyle.panel} ${styles.popup}`,
    itemsAttributes: childAttributes([
      h.DataAttribute('combobox-popup', ''),
      h.DataAttribute('popup', ''),
      h.DataAttribute('size', props.size ?? 'default'),
      h.DataAttribute('radius', props.radius === 'sharp' ? 'sharp' : 'rounded'),
      h.DataAttribute('selection', state.multiple ? 'multiple' : 'single'),
      h.DataAttribute('focus-owner', Primitive.inputId(state.combo.id)),
      h.DataAttribute('keyboard-navigation', String(state.combo.activationTrigger === 'Keyboard')),
    ]),
    itemsScrollClassName: `${popupStyle.viewport} scroll-fade`,
    itemsScrollAttributes: childAttributes([
      h.DataAttribute('popup-viewport', ''),
      h.OnMount(Mounted()),
    ]),
    itemToConfig: (value) => {
      const item = rows.find((item) => itemValue(item) === value) ?? value;
      return {
        className: popupStyle.row,
        content: rowContent(
          {
            label: itemLabel(item),
            icon: typeof item === 'string' ? undefined : item.icon,
            check: true,
          },
          h,
        ),
      };
    },
    renderItemsFooter: () =>
      rows.length
        ? null
        : h.div(
            [
              h.Class(styles.empty(props)),
              h.DataAttribute('slot', 'combobox-empty'),
              h.Role('status'),
              h.Attribute('aria-live', 'polite'),
            ],
            [props.emptyLabel ?? 'No results found.'],
          ),
  };
}
