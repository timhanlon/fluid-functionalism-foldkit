import * as popupStyle from '../../shared/popup/classes';
import { Option } from 'effect';
import { Listbox as Primitive } from '@foldkit/ui';
import { Submodel } from 'foldkit';
import type { Html } from 'foldkit/html';
import { childAttributes } from 'foldkit/html';
import { Model, Message } from './state';
import { Mounted, rowContent } from '../popup';
import * as classes from '../../shared/select/classes';

export {
  Model,
  Message,
  init,
  update,
  Acknowledge,
  type InitConfig,
  type OutMessage,
} from './state';
/** The primitive owns the trigger id used by its focus commands. */
export const triggerId = (model: Model): string => Primitive.buttonId(model.listbox.id);
export interface Item {
  readonly value: string;
  readonly label: string;
  readonly icon?: Html;
  readonly disabled?: boolean;
  readonly group?: string;
}
export interface Props {
  readonly items: readonly Item[];
  readonly value?: string;
  readonly label: string;
  readonly placeholder?: string;
  readonly valueContent?: Html | string;
  readonly icon?: Html;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly error?: string;
  readonly variant?: 'bordered' | 'borderless';
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly name?: string;
  readonly form?: string;
  readonly placement?: Primitive.AnchorConfig['placement'];
  /** Content between the current value and chevron, such as a shortcut chip. */
  readonly triggerTrailing?: readonly Html[];
}
const primitive = Primitive.create<Item, string>();
export const view = Submodel.defineView<Model, Message, Props>((model, props, h) => {
  const value = props.value ?? model.uncontrolledValue;
  const selected = props.items.find((item) => item.value === value);
  return h.div(
    [
      h.Class(classes.field),
      h.DataAttribute('slot', 'select-field'),
      h.Attribute('data-select-lifetime', String(model.lifetime)),
      h.OnUnmount(Message.Unmounted({ lifetime: model.lifetime })),
    ],
    [
      h.submodel({
        slotId: 'behavior',
        model: model.listbox,
        view: primitive.view,
        toParentMessage: (message) => Message.Behavior({ message, lifetime: model.lifetime }),
        viewInputs: {
          items: props.items,
          itemToValue: (item) => item.value,
          maybeSelectedValue: Option.fromUndefinedOr(value),
          isItemDisabled: (item) => !!item.disabled,
          itemToSearchText: (item) => item.label,
          isDisabled: props.disabled,
          isReadOnly: props.readOnly,
          isInvalid: !!props.error,
          ariaLabel: props.label,
          anchor: {
            placement: props.placement ?? 'bottom-start',
            gap: 6,
            padding: 8,
            portal: true,
          },
          className: classes.root,
          attributes: childAttributes([
            h.DataAttribute('slot', 'select'),
            h.DataAttribute('size', props.size ?? 'default'),
            h.DataAttribute('radius', props.radius ?? 'rounded'),
            h.DataAttribute('variant', props.variant ?? 'bordered'),
          ]),
          buttonClassName: classes.trigger(props),
          buttonAttributes: childAttributes([
            h.DataAttribute('slot', 'select-trigger'),
            h.DataAttribute('state', model.listbox.isOpen ? 'open' : 'closed'),
            ...(props.disabled ? [h.Disabled(true)] : []),
            ...(!selected ? [h.DataAttribute('placeholder', '')] : []),
          ]),
          buttonContent: h.span(
            [h.Class(classes.contents(props)), h.DataAttribute('slot', 'select-trigger-content')],
            [
              props.icon
                ? h.span(
                    [
                      h.Class(classes.icon(props)),
                      h.DataAttribute('slot', 'select-icon'),
                      h.AriaHidden(true),
                    ],
                    [props.icon],
                  )
                : null,
              h.span(
                [h.Class(classes.value), h.DataAttribute('slot', 'select-value')],
                [props.valueContent ?? selected?.label ?? props.placeholder ?? 'Select…'],
              ),
              ...(props.triggerTrailing ?? []),
              h.svg(
                [
                  h.Class(classes.chevron(props)),
                  h.DataAttribute('slot', 'select-chevron'),
                  h.AriaHidden(true),
                  h.Attribute('viewBox', '0 0 24 24'),
                  h.Attribute('fill', 'none'),
                  h.Attribute('stroke', 'currentColor'),
                  h.Attribute('stroke-width', '2'),
                  h.Attribute('stroke-linecap', 'round'),
                  h.Attribute('stroke-linejoin', 'round'),
                ],
                [h.path([h.Attribute('d', 'm6 9 6 6 6-6')], [])],
              ),
            ],
          ),
          itemsClassName: `${popupStyle.panel} ${classes.popup}`,
          itemsAttributes: childAttributes([
            h.DataAttribute('popup', ''),
            h.AriaLabel(props.label),
            h.DataAttribute('size', props.size ?? 'default'),
            h.DataAttribute('radius', props.radius === 'sharp' ? 'sharp' : 'rounded'),
          ]),
          itemsScrollClassName: `${popupStyle.viewport} scroll-fade`,
          itemsScrollAttributes: childAttributes([
            h.DataAttribute('popup-viewport', ''),
            h.OnMount(Mounted()),
          ]),
          backdropClassName: popupStyle.shield,
          backdropAttributes: childAttributes([
            h.DataAttribute('popup-backdrop', ''),
            h.AriaHidden(true),
            h.DataAttribute('slot', 'popup-shield'),
            h.DataAttribute('shield-for', `${model.listbox.id}-items`),
          ]),
          itemGroupKey: (item) => item.group ?? '',
          groupToHeading: (key) =>
            key
              ? {
                  content: h.span(
                    [h.Class(popupStyle.heading), h.DataAttribute('popup-heading', '')],
                    [key],
                  ),
                }
              : undefined,
          groupClassName: popupStyle.selectGroup,
          separatorClassName: popupStyle.separator,
          itemToConfig: (item) => ({
            className: popupStyle.row,
            content: rowContent({ label: item.label, icon: item.icon, check: true }, h),
          }),
        },
      }),
      // The primitive's hidden fields do not inherit isDisabled. Own the
      // successful form control here so a disabled Select is not submitted.
      props.name
        ? h.input([
            h.Type('hidden'),
            h.Name(props.name),
            h.Value(value ?? ''),
            h.Disabled(!!props.disabled),
            ...(props.form ? [h.Attribute('form', props.form)] : []),
          ])
        : null,
      props.error
        ? h.span([h.Class(classes.error), h.DataAttribute('slot', 'select-error')], [props.error])
        : null,
    ],
  );
});
