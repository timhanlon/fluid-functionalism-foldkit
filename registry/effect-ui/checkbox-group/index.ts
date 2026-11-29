import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { domMount } from '../dom-mount';
import { mountCheckboxGroup } from '../../shared/checkbox-group/behaviour';
import '../../shared/checkbox/styles.css';

export const GroupBehaviour = domMount('GroupBehaviour', mountCheckboxGroup);

export interface CheckboxGroupProps<Msg, C extends View.Children<Msg>> {
  readonly label: string;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly children: C;
}

/** A labelled list of `Checkbox` rows. */
export function CheckboxGroup<Msg, C extends View.Children<Msg>>(
  h: Html.H<Msg>,
  props: CheckboxGroupProps<Msg, C>,
) {
  return h.div
    .class('ff-checkbox-group')
    .attrs({
      role: 'group',
      'aria-label': props.label,
      'data-size': props.size ?? 'default',
      'data-radius': props.radius ?? 'rounded',
    })
    .onMount(GroupBehaviour({}))
    .children(props.children);
}
