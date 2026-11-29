import type { ChildAttribute, Html, HtmlBuilder } from 'foldkit/html';
import * as Button from '../button';
import { icon } from '../icons';
import type { Appearance } from '../../shared/filter-chips/types';
import { FilterMounted } from './mount';

function appearance<Msg>(props: Appearance, h: HtmlBuilder<Msg>) {
  return [
    ...(props.size ? [h.DataAttribute('size', props.size)] : []),
    ...(props.radius ? [h.DataAttribute('radius', props.radius)] : []),
  ];
}
export function FilterSegment<Msg>(
  props: { label: string; text: string; onPress: Msg },
  h: HtmlBuilder<Msg>,
): Html {
  return h.button(
    [
      h.Class('ff-data-table-filter-segment'),
      h.Type('button'),
      h.AriaLabel(props.label),
      h.OnClick(props.onPress),
    ],
    [props.text],
  );
}
export interface FilterChipProps<Msg> extends Appearance {
  readonly key: string;
  readonly label: string;
  readonly controls: readonly Html[];
  readonly onRemove: Msg;
  readonly icons?: string;
  /** Wrap the remove button with a managed tooltip. By default it has a native tooltip. */
  readonly removeTooltip?: (trigger: (attributes: readonly ChildAttribute[]) => Html) => Html;
}
export function FilterChip<Msg>(props: FilterChipProps<Msg>, h: HtmlBuilder<Msg>): Html {
  const trigger = (attributes: readonly ChildAttribute[]) =>
    Button.view<Msg>(
      {
        label: `Remove the ${props.label} filter`,
        children: [icon('x', props.icons, h)],
        onClick: props.onRemove,
        variant: 'ghost',
        size: 'icon-compact',
        radius: props.radius,
        className: 'ff-data-table-filter-remove ff-data-table-filter-segment',
        attributes: props.removeTooltip ? attributes : [h.Title('Remove filter'), ...attributes],
      },
      h,
    );
  return h.div(
    [
      h.Key(props.key),
      h.Class('ff-data-table-filter'),
      ...appearance(props, h),
      h.OnMount(FilterMounted()),
    ],
    [
      h.span(
        [h.Class('ff-data-table-filter-content')],
        [
          h.span([h.Class('ff-data-table-filter-label')], [props.label]),
          ...props.controls,
          props.removeTooltip ? props.removeTooltip(trigger) : trigger([]),
        ],
      ),
    ],
  );
}
export interface FilterChipsProps extends Appearance {
  readonly chips: readonly Html[];
  readonly actions?: Html;
  readonly hidden?: boolean;
}
export function FilterChips<Msg>(props: FilterChipsProps, h: HtmlBuilder<Msg>): Html {
  return h.div(
    [h.Class('ff-data-table-filters'), h.Hidden(!!props.hidden), ...appearance(props, h)],
    [...props.chips, props.actions ?? null],
  );
}
