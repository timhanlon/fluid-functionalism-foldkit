import type { Html } from '@effect/ui/html';
import '../../shared/input/styles.css';
import '../../shared/textarea/styles.css';

export interface TextareaProps<Msg> {
  readonly id: string;
  readonly value: string;
  readonly onInput?: (value: string) => Msg;
  readonly placeholder?: string;
  readonly name?: string;
  readonly ariaLabel?: string;
  readonly describedBy?: string;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly invalid?: boolean;
  readonly required?: boolean;
  readonly maxLength?: number;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
}

export function Textarea<Msg>(h: Html.H<Msg>, props: TextareaProps<Msg>) {
  const textarea = h.textarea
    .id(props.id)
    .class('ff-textarea')
    .attrs({
      'data-slot': 'textarea',
      'data-size': props.size ?? 'default',
      'data-radius': props.radius ?? 'rounded',
      readonly: props.readOnly ? '' : undefined,
      'aria-invalid': props.invalid ? 'true' : undefined,
      name: props.name,
      'aria-label': props.ariaLabel,
      'aria-describedby': props.describedBy,
      placeholder: props.placeholder,
      required: props.required ? '' : undefined,
      maxlength: props.maxLength === undefined ? undefined : String(props.maxLength),
    })
    .value(props.value)
    .disabled(!!props.disabled);
  const { onInput } = props;
  return onInput && !props.disabled && !props.readOnly
    ? textarea.on('input', ({ value }) => onInput(value))
    : textarea;
}
