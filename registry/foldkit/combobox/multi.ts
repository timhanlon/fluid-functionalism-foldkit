import * as styles from '../../shared/combobox/classes';
import { Combobox as Primitive, Button } from '@foldkit/ui';
import { Mount, Submodel } from 'foldkit';
import { childAttributes } from 'foldkit/html';
import { fieldInputs, type CommonProps, type ItemData } from './field';
import { Model, Message, visibleItems } from './multi-state';
import { icon } from '../icons';
import { Mounted } from './chips-runtime';
import { creation, creationItem } from './creation';

import { itemValue, itemLabel } from '../../shared/combobox/item';
export {
  Model,
  Message,
  OutMessage,
  init,
  update,
  visibleItems,
  type InitConfig,
} from './multi-state';
export interface Props<Data extends ItemData = ItemData> extends CommonProps<Data> {
  readonly values?: readonly string[];
  readonly hideSelected?: boolean;
  readonly allSelectedLabel?: string;
}
const behavior = Primitive.Multi.create<string>();
export const create = <Data extends ItemData = ItemData>() => ({
  view: Submodel.defineView<Model, Message, Props<Data>>((model, props, h) => {
    const values = props.values ?? model.uncontrolledValues ?? [];
    const query = props.inputValue ?? model.query;
    const display = props.inputValue ?? model.combo.inputValue;
    const combo =
      model.combo.inputValue === display ? model.combo : { ...model.combo, inputValue: display };
    const create = creation(props.items, query, props.creatable);
    const rows = [
      ...visibleItems(props.items, query, values, props.hideSelected, props.filter),
      ...(create ? [creationItem(create, props, h)] : []),
    ];
    const allSelected =
      props.hideSelected && !query.trim() && props.items.length > 0 && !rows.length;
    const inputs = fieldInputs(
      {
        combo,
        display,
        resting: '',
        hasSelection: !!values.length,
        multiple: true,
      },
      {
        ...props,
        placeholder: values.length ? '' : props.placeholder,
        emptyLabel: allSelected ? (props.allSelectedLabel ?? props.emptyLabel) : props.emptyLabel,
      },
      rows,
      h,
      {
        behavior: (message) => Message.Behavior({ message, lifetime: model.lifetime }),
        clear: Message.Cleared({ lifetime: model.lifetime }),
        focus: Message.FocusRequested({ lifetime: model.lifetime }),
      },
    );
    return h.div(
      [
        h.Key(`multiple:${model.combo.id}`),
        h.Class(styles.field),
        h.DataAttribute('slot', 'combobox-field'),
        h.Attribute('data-combobox-lifetime', String(model.lifetime)),
        h.OnUnmount(Message.Unmounted({ lifetime: model.lifetime })),
      ],
      [
        h.submodel({
          slotId: 'behavior',
          model: combo,
          view: behavior.view,
          toParentMessage: (message) =>
            message._tag === 'SelectedItem' && create && message.item === create.value
              ? Message.CreatedRequested({ query: create.query, lifetime: model.lifetime })
              : Message.Behavior({ message, lifetime: model.lifetime }),
          viewInputs: {
            ...inputs,
            selectedValues: values,
            inputAttributes: [
              ...(inputs.inputAttributes ?? []),
              ...childAttributes([h.Attribute('size', String(Math.max(1, query.length + 1)))]),
            ],
            renderInputContent: (input) =>
              h.div(
                [
                  h.Class(styles.chips),
                  h.DataAttribute('slot', 'combobox-chips'),
                  h.DataAttribute('has-selection', String(!!values.length)),
                  h.DataAttribute('has-icon', String(!!props.icon)),
                  h.OnMount(
                    Mount.mapMessage(Mounted(), (message) => ({
                      ...message,
                      lifetime: model.lifetime,
                    })),
                  ),
                ],
                [
                  ...values.map((value) => {
                    const label = itemLabel(
                      props.items.find((item) => itemValue(item) === value) ?? value,
                    );
                    return h.keyed('div')(
                      `chip:${value}`,
                      [
                        h.Class(styles.chip(props)),
                        h.DataAttribute('slot', 'combobox-chip'),
                        h.Tabindex(-1),
                        h.AriaLabel(label),
                        h.DataAttribute('combobox-chip', ''),
                        h.DataAttribute('value', value),
                      ],
                      [
                        h.span(
                          [h.Class('truncate'), h.DataAttribute('slot', 'combobox-chip-label')],
                          [label],
                        ),
                        Button.view(
                          {
                            isDisabled: props.disabled || props.readOnly,
                            onClick: Message.Removed({ value, lifetime: model.lifetime }),
                            toView: ({ button }) =>
                              h.button(
                                [
                                  ...button,
                                  h.Tabindex(-1),
                                  h.AriaLabel(`Remove ${label}`),
                                  h.Class(styles.remove(props)),
                                  h.DataAttribute('slot', 'combobox-chip-remove'),
                                  h.DataAttribute('chip-remove', ''),
                                ],
                                [
                                  icon('x', props.icons, h, {
                                    attributes: [h.Attribute('stroke-width', '2')],
                                  }),
                                ],
                              ),
                          },
                          h,
                        ),
                      ],
                    );
                  }),
                  h.keyed('span')(
                    'input',
                    [
                      h.Class('flex min-w-6 flex-auto'),
                      h.DataAttribute('slot', 'combobox-chip-input'),
                    ],
                    [input],
                  ),
                ],
              ),
          },
        }),
        props.error
          ? h.span(
              [
                h.Id(`${model.combo.id}-error`),
                h.Class(styles.error),
                h.DataAttribute('slot', 'combobox-error'),
              ],
              [props.error],
            )
          : null,
      ],
    );
  }),
});
export const { view } = create();
