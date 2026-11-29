import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { domMount } from '../dom-mount';
import { Icon } from '../icons';
import { linkDescriptions } from '../../shared/field/behaviour';
import '../../shared/field/styles.css';

export type Orientation = 'vertical' | 'horizontal' | 'responsive';
export interface FieldParts<Msg, C extends View.Children<Msg> = []> {
  readonly children?: C;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
}
const shape = (props: { readonly size?: string; readonly radius?: string }) => ({
  'data-size': props.size,
  'data-radius': props.radius,
});

/** Points this field's control at its own descriptions and errors. */
export const FieldDescriptions = domMount('FieldDescriptions', linkDescriptions);

/** Each part returns its builder, so callers chain attributes and handlers. */
export function Field<Msg, C extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: FieldParts<Msg, C> & {
    readonly orientation?: Orientation;
    readonly invalid?: boolean;
    readonly label?: string;
  },
) {
  return h.div
    .class('ff-field')
    .attrs({
      'data-slot': 'field',
      'data-orientation': props.orientation ?? 'vertical',
      'data-invalid': String(!!props.invalid),
      ...shape(props),
      role: props.label ? 'group' : undefined,
      'aria-label': props.label,
    })
    .onMount(FieldDescriptions({}))
    .children(props.children ?? []);
}

const slot = <Msg, C extends View.Children<Msg>>(
  builder: Html.H<Msg>['div'],
  className: string,
  name: string,
  props: FieldParts<Msg, C>,
) =>
  builder
    .class(className)
    .attrs({ 'data-slot': name, ...shape(props) })
    .children(props.children ?? []);

export const FieldGroup = <Msg, C extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: FieldParts<Msg, C>,
) => slot(h.div, 'ff-field-group', 'field-group', props);

export const FieldContent = <Msg, C extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: FieldParts<Msg, C>,
) => slot(h.div, 'ff-field-content', 'field-content', props);

export const FieldTitle = <Msg, C extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: FieldParts<Msg, C>,
) => slot(h.div, 'ff-field-title', 'field-title', props);

export function FieldSet<Msg, C extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: FieldParts<Msg, C> & { readonly disabled?: boolean },
) {
  return h.fieldset
    .class('ff-field-set')
    .attrs({ 'data-slot': 'field-set', ...shape(props) })
    .disabled(!!props.disabled)
    .children(props.children ?? []);
}

export function FieldLegend<Msg, C extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: FieldParts<Msg, C> & { readonly variant?: 'legend' | 'label' },
) {
  return h.legend
    .class('ff-field-legend')
    .attrs({
      'data-slot': 'field-legend',
      'data-variant': props.variant ?? 'legend',
      ...shape(props),
    })
    .children(props.children ?? []);
}

export function FieldLabel<Msg, C extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: FieldParts<Msg, C> & { readonly htmlFor?: string },
) {
  return h.label
    .class('ff-field-label')
    .attrs({
      'data-slot': 'field-label',
      ...shape(props),
      for: props.htmlFor,
      id: props.htmlFor ? `${props.htmlFor}-label` : undefined,
    })
    .children(props.children ?? []);
}

export function FieldDescription<Msg, C extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: FieldParts<Msg, C> & { readonly id: string },
) {
  return h.p
    .id(props.id)
    .class('ff-field-description')
    .attrs({ 'data-slot': 'field-description', ...shape(props) })
    .children(props.children ?? []);
}

export function errorMessages(
  errors: readonly ({ readonly message?: string } | undefined)[],
): readonly string[] {
  return [...new Set(errors.flatMap((error) => (error?.message ? [error.message] : [])))];
}

/** The field's errors, from children or from validation `errors`; nothing
 * when there are none. */
export function FieldError<Msg, C extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: FieldParts<Msg, C> & {
    readonly id: string;
    readonly errors?: readonly ({ readonly message?: string } | undefined)[];
    readonly icons?: string;
  },
) {
  const messages = errorMessages(props.errors ?? []);
  const children = props.children ?? [];
  if (!children.length && !messages.length) return null;
  return h.div
    .id(props.id)
    .class('ff-field-error')
    .attrs({ 'data-slot': 'field-error', role: 'alert', ...shape(props) })
    .children(
      h.span
        .class('ff-field-error-icon')
        .attr('aria-hidden', 'true')
        .children(Icon<Msg>('circle-alert', props.icons)),
      h.div
        .class('ff-field-error-content')
        .children(
          children.length
            ? children
            : messages.length > 1
              ? [h.ul(messages.map((message) => h.li(message)))]
              : [messages[0]!],
        ),
    );
}

export function FieldSeparator<Msg, C extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: FieldParts<Msg, C>,
) {
  const children = props.children ?? [];
  return h.div
    .class('ff-field-separator')
    .attrs({ 'data-slot': 'field-separator', ...shape(props) })
    .children(
      h.div.class('ff-field-separator-line').attr('aria-hidden', 'true'),
      children.length ? h.span.class('ff-field-separator-text').children(children) : null,
    );
}
