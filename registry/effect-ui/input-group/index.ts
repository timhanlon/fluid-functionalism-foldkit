import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { mountHover } from '../../../src/fluid-hover/engine';
import { domMount } from '../dom-mount';
import '../../shared/input-field/styles.css';

/** Fluid's hover over the group's own fields; it draws no highlight. */
export const GroupHover = domMount(
  'GroupHover',
  (element: HTMLElement) =>
    mountHover(element, {
      itemSelector: '[data-input-field]',
      axis: 'y',
      nearest: false,
      renderHighlight: false,
      ownsItem: (item) => item.closest('.ff-input-group') === element,
    }).dispose,
);

export interface InputGroupProps<Msg, C extends View.Children<Msg>> {
  readonly children: C;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly className?: string;
}

/** Stacks InputFields as one surface. */
export function InputGroup<Msg, C extends View.Children<Msg>>(
  h: Html.H<Msg>,
  props: InputGroupProps<Msg, C>,
) {
  return h.div
    .class('ff-input-group', props.className)
    .attrs({ 'data-size': props.size ?? 'default', 'data-radius': props.radius ?? 'rounded' })
    .onMount(GroupHover({}))
    .children(props.children);
}
