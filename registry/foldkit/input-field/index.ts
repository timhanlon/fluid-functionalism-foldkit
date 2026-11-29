import { Input as Primitive } from '@foldkit/ui';
import type { Attribute, Html, HtmlBuilder } from 'foldkit/html';
import { icon } from '../icons';
import * as classes from '../../shared/input-field/classes';

export interface Props<Message> {
  readonly id: string;
  readonly label: string;
  readonly labelHidden?: boolean;
  readonly value: string;
  readonly onInput?: (value: string) => Message;
  readonly placeholder?: string;
  readonly type?: string;
  readonly name?: string;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly error?: string;
  readonly icon?: Html;
  /** The icon set for the error's alert glyph. */
  readonly icons?: string;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly className?: string;
  readonly attributes?: readonly Attribute<Message>[];
}

export function view<Message>(props: Props<Message>, h: HtmlBuilder<Message>): Html {
  return Primitive.view(
    {
      id: props.id,
      value: props.value,
      onInput: props.onInput,
      placeholder: props.placeholder,
      type: props.type,
      name: props.name,
      isDisabled: props.disabled,
      isReadOnly: props.readOnly,
      isInvalid: !!props.error,
      hasDescription: !!props.error,
      toView: ({ input, label, description }) =>
        h.div(
          [
            h.Class(classes.root(props)),
            h.DataAttribute('input-field', ''),
            ...(props.size ? [h.DataAttribute('size', props.size)] : []),
            ...(props.radius ? [h.DataAttribute('radius', props.radius)] : []),
            ...(props.disabled ? [h.DataAttribute('disabled', '')] : []),
            ...(props.error ? [h.DataAttribute('invalid', '')] : []),
          ],
          [
            h.label(
              [...label, h.Class(classes.label(props))],
              [
                h.span(
                  [
                    h.Class(classes.reserve),
                    h.AriaHidden(true),
                    h.Style({ 'font-variation-settings': classes.semibold }),
                  ],
                  [props.label],
                ),
                h.span(
                  [
                    h.Class(classes.caption(props)),
                    h.Style({ 'font-variation-settings': classes.normal }),
                  ],
                  [props.label],
                ),
              ],
            ),
            // A second label makes the icon and empty padding focus the control natively.
            h.label(
              [...label, h.Class(classes.surface(props)), h.DataAttribute('slot', 'input-surface')],
              [
                props.icon
                  ? h.span(
                      [
                        h.Class(classes.icon(props)),
                        h.DataAttribute('slot', 'input-icon'),
                        h.AriaHidden(true),
                      ],
                      [props.icon],
                    )
                  : null,
                h.input([
                  ...input,
                  h.AriaLabel(props.label),
                  h.Class(classes.control(props)),
                  h.DataAttribute('slot', 'input-control'),
                  h.Style({ 'font-variation-settings': classes.normal }),
                  ...(props.attributes ?? []),
                ]),
              ],
            ),
            props.error
              ? h.div(
                  [
                    ...description,
                    h.Class(classes.error(props)),
                    h.DataAttribute('slot', 'input-error'),
                    h.Style({ 'font-variation-settings': classes.normal }),
                  ],
                  [
                    h.span(
                      [h.AriaHidden(true), h.Class('contents')],
                      [icon('circle-alert', props.icons, h)],
                    ),
                    props.error,
                  ],
                )
              : null,
          ],
        ),
    },
    h,
  );
}
