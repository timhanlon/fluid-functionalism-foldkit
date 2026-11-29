import * as chipStyle from '../../shared/filter-chips/classes';
import type { ChildAttribute, Html, HtmlBuilder } from 'foldkit/html';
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
      h.DataAttribute('slot', 'data-table-filter-segment'),
      h.Class(chipStyle.segment),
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
    h.button(
      [
        h.Type('button'),
        h.AriaLabel(`Remove the ${props.label} filter`),
        h.OnClick(props.onRemove),
        h.Class(chipStyle.remove(props.size)),
        h.DataAttribute('slot', 'data-table-filter-segment'),
        ...(!props.removeTooltip ? [h.Title('Remove filter')] : []),
        ...attributes,
      ],
      [icon('x', props.icons, h)],
    );
  return h.div(
    [
      h.Key(props.key),
      h.DataAttribute('slot', 'data-table-filter'),
      h.Class(chipStyle.chip(props)),
      ...appearance(props, h),
      h.OnMount(FilterMounted()),
    ],
    [
      h.span(
        [h.DataAttribute('slot', 'data-table-filter-content'), h.Class(chipStyle.content)],
        [
          h.span([h.Class(chipStyle.label(props.size))], [props.label]),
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
    [
      h.DataAttribute('slot', 'data-table-filter-chips'),
      h.Class(chipStyle.chips),
      h.Hidden(!!props.hidden),
      ...appearance(props, h),
    ],
    [...props.chips, props.actions ?? null],
  );
}
