import type { Html } from '@effect/ui/html';
import type { View } from '@effect/ui';
import type { Scope } from 'effect';
import { Button } from '../button';
import { domMount } from '../dom-mount';
import { Icon } from '../icons';
import { Tooltip } from '../tooltip';
import type { Appearance } from '../../shared/filter-chips/types';
import { mountFilterVisuals } from '../../shared/filter-chips/visuals';

const RunFilterVisuals = domMount('RunFilterVisuals', mountFilterVisuals);

export function FilterSegment<Msg>(
  h: Html.H<Msg>,
  props: { label: string; text: string; onPress: Msg },
) {
  return h.button
    .class('ff-data-table-filter-segment')
    .attrs({ type: 'button', 'aria-label': props.label })
    .on('click', props.onPress)
    .children(props.text);
}

export interface FilterChipProps<Msg> extends Appearance {
  readonly key: string;
  readonly label: string;
  readonly controls: View.Input<Msg, Scope.Scope>;
  readonly onRemove: Msg;
  readonly icons?: string;
}
export function FilterChip<Msg>(h: Html.H<Msg>, props: FilterChipProps<Msg>) {
  return h.div
    .key(props.key)
    .class('ff-data-table-filter')
    .attrs({ 'data-size': props.size, 'data-radius': props.radius })
    .onMount(RunFilterVisuals({}))
    .children(
      h.span.class('ff-data-table-filter-content').children(
        h.span.class('ff-data-table-filter-label').children(props.label),
        props.controls,
        Tooltip(h, {
          key: 'filter-remove-' + props.key,
          props: { content: 'Remove filter', radius: props.radius },
          trigger: (element) =>
            Button(h, {
              element,
              label: `Remove the ${props.label} filter`,
              children: Icon<Msg>('x', props.icons),
              onPress: props.onRemove,
              variant: 'ghost',
              size: 'icon-compact',
              radius: props.radius,
              className: 'ff-data-table-filter-remove ff-data-table-filter-segment',
            }),
        }),
      ),
    );
}
export interface FilterChipsProps<Msg> extends Appearance {
  readonly chips: View.Input<Msg, Scope.Scope>;
  readonly actions?: View.Input<Msg, Scope.Scope>;
  readonly hidden?: boolean;
}
export function FilterChips<Msg>(h: Html.H<Msg>, props: FilterChipsProps<Msg>) {
  return h.div
    .class('ff-data-table-filters')
    .attrs({
      'data-size': props.size,
      'data-radius': props.radius,
      hidden: props.hidden ? '' : undefined,
    })
    .children(props.chips, props.actions ?? null);
}
