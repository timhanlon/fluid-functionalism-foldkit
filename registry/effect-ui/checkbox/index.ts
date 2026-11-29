import type { Html } from '@effect/ui/html';
import { Checkbox as KitCheckbox, type ButtonElement } from '@effect/ui-kit';
import { domMount } from '../dom-mount';
import { path, svg } from '../svg';
import { mountControlKeys } from '../../shared/checkbox/keys';
import '../../shared/checkbox/styles.css';
import '../../shared/checkbox/control.css';

export interface CheckboxProps<Msg> {
  readonly id: string;
  readonly label: string;
  readonly checked: boolean;
  readonly indeterminate?: boolean;
  readonly onToggle: (checked: boolean) => Msg;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly name?: string;
  readonly value?: string;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
}

const check = <Msg>(indeterminate: boolean | undefined, className: string) =>
  svg<Msg>()
    .class(className)
    .attrs({
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    })
    .children(
      path<Msg>().attrs({ d: indeterminate ? 'M7 12H17' : 'M6 12L10 16L18 8', pathLength: '1' }),
    );

/** A labelled checkbox row, as CheckboxGroup lists them. */
export function Checkbox<Msg>(h: Html.H<Msg>, props: CheckboxProps<Msg>) {
  return KitCheckbox(h, {
    key: props.id,
    props: {
      checked: props.checked,
      indeterminate: props.indeterminate,
      disabled: props.disabled,
      readOnly: props.readOnly,
      name: props.name,
      value: props.name ? props.value : undefined,
    },
    onEmit: { Toggled: ({ checked }) => props.onToggle(checked) },
    view: (checkbox) =>
      h.div.class('ff-checkbox-item').children(
        checkbox
          .root(
            h.button
              .id(props.id)
              .class('ff-checkbox')
              .attrs({
                'data-size': props.size,
                'data-radius': props.radius,
                'aria-labelledby': `${props.id}-label`,
                tabindex: '0',
              }),
          )
          .children(
            h.span
              .class('ff-checkbox-glyph')
              .attr('aria-hidden', 'true')
              .children(
                h.span.class('ff-checkbox-border'),
                check<Msg>(props.indeterminate, 'ff-checkbox-check'),
              ),
            h.span
              .id(`${props.id}-label`)
              .class('ff-checkbox-label')
              .children(
                h.span.class('ff-checkbox-sizer').attr('aria-hidden', 'true').children(props.label),
                h.span.class('ff-checkbox-text').children(props.label),
              ),
          ),
      ),
  });
}

/** Enter clicks a checkbox inside a choice card; elsewhere it does nothing. */
export const ControlKeys = domMount('ControlKeys', mountControlKeys);

export interface CheckboxControlProps<Msg> extends Omit<CheckboxProps<Msg>, 'label'> {
  readonly invalid?: boolean;
  readonly required?: boolean;
  readonly ariaLabel?: string;
  /** Another part's builder, such as `field.control(h.button)`. */
  readonly element?: ButtonElement<Msg>;
}

/** A standalone control, composed with Field's label; `Checkbox` is the full
 * labelled row. */
export function CheckboxControl<Msg>(h: Html.H<Msg>, props: CheckboxControlProps<Msg>) {
  return KitCheckbox(h, {
    key: props.id,
    props: {
      checked: props.checked,
      indeterminate: props.indeterminate,
      disabled: props.disabled,
      readOnly: props.readOnly,
    },
    onEmit: { Toggled: ({ checked }) => props.onToggle(checked) },
    view: (checkbox) => {
      const control = checkbox
        .root(
          (props.element ?? h.button)
            .id(props.id)
            .class('ff-checkbox-control')
            .attrs({
              'data-slot': 'checkbox',
              'data-size': props.size ?? 'default',
              'data-radius': props.radius ?? 'rounded',
              tabindex: props.disabled ? '-1' : '0',
              'aria-invalid': props.invalid ? 'true' : undefined,
              'aria-label': props.ariaLabel,
              // Field's label takes `${id}-label`, as Foldkit's primitive pointed at.
              'aria-labelledby': `${props.id}-label`,
            })
            .onMount(ControlKeys({})),
        )
        .children(
          check<Msg>(props.indeterminate, 'ff-checkbox-control-check').attr('aria-hidden', 'true'),
        );
      if (!props.name && !props.required) return control;
      return h.span.class('ff-checkbox-control-root').children(
        control,
        h.input
          .class('ff-checkbox-form-mirror')
          .attrs({
            type: 'checkbox',
            'aria-hidden': 'true',
            tabindex: '-1',
            value: props.value ?? 'on',
            name: props.name,
          })
          .checked(props.checked)
          .disabled(!!props.disabled)
          .attr('required', props.required ? '' : undefined),
      );
    },
  });
}
