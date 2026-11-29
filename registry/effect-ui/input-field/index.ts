import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Input as KitInput } from '@effect/ui-kit';
import { Icon } from '../icons';
import '../../shared/input-field/styles.css';

export interface InputFieldProps<Msg> {
  readonly id: string;
  readonly label: string;
  readonly labelHidden?: boolean;
  readonly value: string;
  readonly onInput?: (value: string) => Msg;
  readonly placeholder?: string;
  readonly type?: string;
  readonly name?: string;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly error?: string;
  readonly icon?: View.Content<Msg>;
  /** The icon set for the error's alert glyph. */
  readonly icons?: string;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly className?: string;
}

/** A labelled input with an optional icon and error, as InputGroup stacks. */
export function InputField<Msg>(h: Html.H<Msg>, props: InputFieldProps<Msg>) {
  const errorId = `${props.id}-description`;
  const { onInput } = props;
  return h.div
    .class('ff-input-field', props.className)
    .attrs({
      'data-input-field': '',
      'data-size': props.size,
      'data-radius': props.radius,
      'data-disabled': props.disabled ? '' : undefined,
      'data-invalid': props.error ? '' : undefined,
    })
    .children(
      h.label
        .class('ff-input-label', props.labelHidden && 'ff-input-label-hidden')
        .attr('for', props.id)
        .children(props.label),
      // A second label makes the icon and empty padding focus the control natively.
      h.label
        .class('ff-input-surface')
        .attr('for', props.id)
        .children(
          props.icon
            ? h.span.class('ff-input-icon').attr('aria-hidden', 'true').children(props.icon)
            : null,
          KitInput(h, {
            element: h.input
              .id(props.id)
              .class('ff-input-control')
              .attrs({
                type: props.type ?? 'text',
                name: props.name,
                placeholder: props.placeholder,
                readonly: props.readOnly ? '' : undefined,
                'data-readonly': props.readOnly ? '' : undefined,
                'aria-invalid': props.error ? 'true' : undefined,
                'data-invalid': props.error ? '' : undefined,
                'aria-describedby': props.error ? errorId : undefined,
              }),
            props: { value: props.value, disabled: props.disabled },
            onUpdate: onInput && !props.readOnly ? ({ value }) => onInput(value) : undefined,
          }),
        ),
      props.error
        ? h.div
            .id(errorId)
            .class('ff-input-error')
            .children(
              h.span
                .class('contents')
                .attr('aria-hidden', 'true')
                .children(Icon<Msg>('circle-alert', props.icons)),
              props.error,
            )
        : null,
    );
}
