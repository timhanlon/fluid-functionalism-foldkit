import type { Html } from '@effect/ui/html';
import { RadioGroup as KitRadioGroup } from '@effect/ui-kit';
import { domMount } from '../dom-mount';
import { mountRadioGroup } from '../../shared/radio-group/behaviour';
import '../../shared/radio-group/styles.css';

export interface RadioItem {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}
export interface RadioGroupProps<Msg> {
  readonly items: readonly RadioItem[];
  readonly value?: string;
  readonly label: string;
  readonly onPick: (value: string) => Msg;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly disabled?: boolean;
  readonly name?: string;
  readonly key?: string;
}

/** The kit moves focus and picks on both arrow axes, so no extra keys. */
export const RadioBehaviour = domMount('RadioBehaviour', (root: HTMLElement) =>
  mountRadioGroup(root, { horizontalKeys: false }),
);

/** A labelled vertical list of radios with Fluid's sliding selection. */
export function RadioGroup<Msg>(h: Html.H<Msg>, props: RadioGroupProps<Msg>) {
  return KitRadioGroup(h, {
    key: props.key,
    props: {
      value: props.value ?? null,
      items: props.items.map(({ value, disabled }) => ({ value, disabled })),
      disabled: props.disabled,
      name: props.name,
    },
    onEmit: { Picked: ({ value }) => props.onPick(value) },
    view: (radioGroup) =>
      radioGroup
        .root(
          h.div
            .class('ff-radio-group')
            .attrs({
              'aria-label': props.label,
              'aria-orientation': 'vertical',
              'data-size': props.size ?? 'default',
              'data-radius': props.radius ?? 'rounded',
            })
            .onMount(RadioBehaviour({})),
        )
        .children(
          props.items.map((item) =>
            radioGroup
              .radio({ element: h.button.key(item.value).class('ff-radio'), value: item.value })
              .children(
                h.span
                  .class('ff-radio-glyph')
                  .attr('aria-hidden', 'true')
                  .children(h.span.class('ff-radio-border'), h.span.class('ff-radio-dot')),
                h.span
                  .class('ff-radio-label')
                  .children(
                    h.span.class('ff-radio-sizer').attr('aria-hidden', 'true').children(item.label),
                    h.span.class('ff-radio-text').children(item.label),
                  ),
              ),
          ),
        ),
  });
}
