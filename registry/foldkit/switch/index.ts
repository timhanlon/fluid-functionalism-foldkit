import type { ThumbTransition } from '../../shared/switch/drag';
import { Switch as Primitive } from '@foldkit/ui';
import { Mount } from 'foldkit';
import { type Html, type HtmlBuilder } from 'foldkit/html';
import { Mounted } from './runtime';
import {
  rowClass,
  trackClass,
  trackStyle,
  thumbClass,
  labelClass,
} from '../../shared/switch/classes';

export interface Props<Message> {
  readonly id: string;
  readonly label: string;
  readonly checked: boolean;
  readonly onToggle: (checked: boolean) => Message;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly name?: string;
  readonly value?: string;
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly size?: 'default' | 'compact';
  readonly className?: string;
  readonly thumbTransition?: ThumbTransition;
}

export function view<Message>(props: Props<Message>, h: HtmlBuilder<Message>): Html {
  return Primitive.view(
    {
      id: props.id,
      isChecked: props.checked,
      onToggle: props.onToggle,
      isDisabled: props.disabled,
      isReadOnly: props.readOnly,
      name: props.name,
      value: props.value,
      toView: ({ button, hiddenInput }) =>
        h.div(
          [],
          [
            h.button(
              [
                ...button,
                h.Id(props.id),
                h.Disabled(!!props.disabled),
                h.Class(rowClass(props)),
                h.DataAttribute('size', props.size ?? 'default'),
                h.DataAttribute('radius', props.radius ?? 'rounded'),
                h.OnMount(
                  Mount.mapMessage(Mounted(), (message) => props.onToggle(message.checked)),
                ),
              ],
              [
                h.span(
                  [
                    h.Class(trackClass(props)),
                    h.DataAttribute('slot', 'switch-track'),
                    h.Style(trackStyle(props)),
                    h.AriaHidden(true),
                  ],
                  [
                    h.span(
                      [
                        h.Class(thumbClass(props)),
                        h.DataAttribute('slot', 'switch-thumb'),
                        ...(props.thumbTransition
                          ? [
                              h.DataAttribute(
                                'switch-transition',
                                JSON.stringify(props.thumbTransition),
                              ),
                            ]
                          : []),
                      ],
                      [],
                    ),
                  ],
                ),
                h.span(
                  [
                    h.Id(Primitive.labelId(props.id)),
                    h.Class(labelClass(props)),
                    h.DataAttribute('slot', 'switch-label'),
                  ],
                  [props.label],
                ),
              ],
            ),
            props.name
              ? h.input([...hiddenInput, h.Disabled(!!props.disabled || !props.checked)])
              : null,
          ],
        ),
    },
    h,
  );
}
