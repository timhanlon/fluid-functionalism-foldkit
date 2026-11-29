import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Button as KitButton, type ButtonElement } from '@effect/ui-kit';
import { circle, g, svg } from '../svg';
import '../../shared/button/styles.css';
export type Variant = 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'destructive';
export type Size = 'default' | 'compact' | 'icon' | 'icon-compact';
export interface ButtonProps<Msg> {
  readonly children: View.Input<Msg>;
  readonly onPress?: Msg;
  readonly variant?: Variant;
  readonly size?: Size;
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly disabled?: boolean;
  readonly loading?: boolean;
  readonly active?: boolean;
  readonly type?: 'button' | 'submit' | 'reset';
  readonly label?: string;
  readonly leadingIcon?: View.Content<Msg>;
  readonly trailingIcon?: View.Content<Msg>;
  readonly className?: string;
}

/** The Fluid button's state attributes, for a native button another part
 * may own. */
export function buttonAttributes<Msg>(props: ButtonProps<Msg>) {
  const iconOnly = props.size === 'icon' || props.size === 'icon-compact';
  return {
    'data-variant': props.variant ?? 'primary',
    'data-size': props.size ?? 'default',
    'data-radius': props.radius ?? 'rounded',
    'data-active': String(!!props.active),
    'data-loading': String(!!props.loading),
    'aria-busy': String(!!props.loading),
    'aria-label': props.label,
    'data-leading': !iconOnly && props.leadingIcon ? '' : undefined,
    'data-trailing': !iconOnly && props.trailingIcon ? '' : undefined,
    tabindex: '0',
  };
}

/** The Fluid button's background and content, with the spinner while loading. */
export function ButtonContent<Msg>(h: Html.H<Msg>, props: ButtonProps<Msg>) {
  const iconOnly = props.size === 'icon' || props.size === 'icon-compact';
  const iconSize = props.size === 'compact' || props.size === 'icon-compact' ? '14' : '16';
  const content: View.Input<Msg> = iconOnly
    ? props.children
    : [
        props.leadingIcon ?? null,
        h.span.class('ff-button-label').children(props.children),
        props.trailingIcon ?? null,
      ];
  return [
    h.span.class('ff-button-background').attr('aria-hidden', 'true'),
    h.span.class('ff-button-content').children(
      h.span.class('ff-button-reserved').children(content),
      props.loading
        ? h.span
            .class('ff-button-spinner')
            .attr('aria-hidden', 'true')
            .children(
              svg<Msg>()
                .attrs({ width: iconSize, height: iconSize, viewBox: '0 0 16 16', fill: 'none' })
                .children(
                  g<Msg>()
                    .class('ff-spinner-turn')
                    .children(
                      circle<Msg>().class('ff-spinner-breathe').attrs({
                        cx: '8',
                        cy: '8',
                        r: '6.25',
                        stroke: 'currentColor',
                        'stroke-width': '1.5',
                        'stroke-linecap': 'round',
                        pathLength: '100',
                        transform: 'rotate(-90 8 8)',
                      }),
                    ),
                ),
            )
        : null,
    ),
  ] as const;
}

/** Fluid visuals on a native button whose interaction another part may own,
 * such as a tooltip or menu trigger. The caller passes that part's builder. */
export function ButtonDecoration<Msg, R>(
  h: Html.H<Msg>,
  element: ButtonElement<Msg, R>,
  props: ButtonProps<Msg>,
): ButtonElement<Msg, R> {
  return element
    .class('ff-button', props.className)
    .attrs(buttonAttributes(props))
    .children(...ButtonContent(h, props));
}

/** A Fluid button. Pass `element` to stack it on another part's trigger. */
export function Button<Msg, R = never>(
  h: Html.H<Msg>,
  props: ButtonProps<Msg> & { readonly element?: ButtonElement<Msg, R> },
): ButtonElement<Msg, R> {
  const inert = !!props.disabled || !!props.loading;
  return KitButton(h, {
    element: ButtonDecoration(h, props.element ?? (h.button as ButtonElement<Msg, R>), props),
    props: { disabled: inert, type: props.type ?? 'button' },
    onPress: props.onPress,
  });
}
