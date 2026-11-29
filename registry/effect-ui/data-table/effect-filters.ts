// The Effect UI DataTable's filter chips, as the Foldkit parts.ts draws them:
// one chip per column filter with its operator menu and value controls, the
// remove button, then Add filter and the parent's filter actions.
import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import type { Table as Engine } from '@tanstack/table-core';
import type { Scope } from 'effect';
import { colors, type Color } from '../../shared/badge/colors';
import { Button } from '../button';
import { fromNative } from '../../shared/calendar/dates';
import { none, range, single } from '../../shared/calendar/selection';
import { DatePicker } from '../date-picker';
import { domMount } from '../dom-mount';
import { Dropdown, type DropdownItem } from '../dropdown';
import { Icon } from '../icons';
import { Input } from '../input';
import { Tooltip } from '../tooltip';
import { metaOf } from '../../shared/data-table/engine';
import { dateFilterPresets, filterOf, optionOf, textOps } from '../../shared/data-table/filters';
import { mountFilterVisuals } from '../../shared/data-table/filter-visuals';
import { dateOfIso } from '../../shared/data-table/transitions';
import type { FilterValue, TextOp } from '../../shared/data-table/types';
import {
  action,
  DataTableMessage as M,
  type DataTableModel,
  type EffectProps,
} from './effect-model';
import { ActionMenu, filterItems, iconTrigger } from './effect-parts';

type Msg = typeof M.Type;
type H = Html.H<Msg>;

/** The chip's width spring, typing flag and segment hover. */
const RunFilterVisuals = domMount('RunFilterVisuals', mountFilterVisuals);

const changed = (columnId: string, value: FilterValue) =>
  M.ReportedTable({ action: { _tag: 'FilterChanged', columnId, value } });
const dayOfIso = (iso: string | undefined) => {
  const date = dateOfIso(iso);
  return date ? fromNative(date) : undefined;
};

/** A filter chip's segment that opens a menu: the operator, or the picked
 * options. Its trigger is the bare segment, as the Foldkit custom trigger. */
function SegmentMenu<T>(
  h: H,
  model: DataTableModel,
  props: EffectProps<T>,
  key: string,
  options: {
    readonly label: string;
    readonly items: readonly DropdownItem[];
    readonly selection: NonNullable<Parameters<typeof Dropdown<Msg>>[1]['props']['selection']>;
    readonly kind: 'operator' | 'options';
    readonly triggerAttributes?: Readonly<Record<string, string>>;
    readonly className?: string;
    readonly content: readonly (View.Content<Msg> | null)[];
    readonly itemLeading?: Parameters<typeof Dropdown<Msg>>[1]['itemLeading'];
  },
) {
  return ActionMenu(h, model, props, key, {
    label: options.label,
    items: options.items,
    chevron: false,
    selection: options.selection,
    popupAttributes: { 'data-table-filter-menu': options.kind },
    itemLeading: options.itemLeading,
    trigger: (element) =>
      element
        .class('ff-data-table-filter-segment', options.className ?? '')
        .attrs({ 'aria-label': options.label, ...options.triggerAttributes })
        .children(h.span.class('ff-dropdown-trigger-content').children(...options.content)),
  });
}

function Chip<T>(
  h: H,
  model: DataTableModel,
  props: EffectProps<T>,
  table: Engine<T>,
  id: string,
  filter: FilterValue,
) {
  const column = table.getColumn(id);
  if (!column) return null;
  const label = metaOf(column).label ?? String(column.columnDef.header ?? id);
  const operator = (
    word: string,
    current: string,
    ops: readonly string[],
    change: (op: string) => FilterValue,
  ) =>
    SegmentMenu(h, model, props, `filter-op-${id}`, {
      label: `${label}: ${word}`,
      kind: 'operator',
      items: ops.map((op) => ({
        label: op.charAt(0).toUpperCase() + op.slice(1),
        value: action({ _tag: 'FilterChanged', columnId: id, value: change(op) }),
      })),
      selection: {
        mode: 'single',
        value: action({ _tag: 'FilterChanged', columnId: id, value: change(current) }),
      },
      content: [h.span.children(word)],
    });
  const field = (
    name: string,
    value: string,
    onInput: (value: string) => Msg,
    type = 'text',
    ariaLabel = `${label} ${name === 'Min' ? 'from' : name === 'Max' ? 'to' : name}`,
  ) =>
    Input(h, {
      id: `${model.id}-filter-${encodeURIComponent(id)}-${name}`,
      value,
      onInput,
      type,
      ariaLabel,
      placeholder: name === 'value' ? 'text' : name.toLowerCase(),
      size: props.size,
      radius: props.radius,
    });
  let controls: readonly View.Content<Msg, Scope.Scope>[] = [];
  if (typeof filter === 'string' || filter.kind === 'text') {
    const current = typeof filter === 'string' ? { kind: 'text' as const, query: filter } : filter;
    controls = [
      operator(current.op ?? 'contains', current.op ?? 'contains', textOps, (op) => ({
        ...current,
        op: op as TextOp,
      })),
      h.label
        .key('value')
        .class('ff-data-table-filter-segment')
        .attr('hidden', current.op === 'is empty' || current.op === 'is not empty' ? '' : undefined)
        .children(
          field(
            'value',
            current.query,
            (query) => changed(id, { ...current, query }),
            'text',
            `${label} ${current.op ?? 'contains'}`,
          ),
        ),
    ];
  } else if (filter.kind === 'number') {
    controls = [
      h.span.key('from').class('ff-data-table-filter-word').children('from'),
      h.label
        .key('range')
        .class('ff-data-table-filter-segment')
        .children(
          field(
            'Min',
            filter.min === undefined ? '' : String(filter.min),
            (value) => changed(id, { ...filter, min: value === '' ? undefined : Number(value) }),
            'number',
          ),
          h.span.class('ff-data-table-filter-range-connector').children('to'),
          field(
            'Max',
            filter.max === undefined ? '' : String(filter.max),
            (value) => changed(id, { ...filter, max: value === '' ? undefined : Number(value) }),
            'number',
          ),
        ),
    ];
  } else if (filter.kind === 'date') {
    const isRange = !filter.op || filter.op === 'between';
    const one = dayOfIso(filter.op === 'before' ? filter.to : filter.from);
    controls = [
      operator(
        filter.op ?? 'between',
        filter.op ?? 'between',
        ['between', 'before', 'after'],
        (word) => {
          const op = word as 'between' | 'before' | 'after';
          const day =
            filter.op === 'before'
              ? filter.to
              : filter.op === 'after'
                ? filter.from
                : (filter.from ?? filter.to);
          return op === 'before' ? { kind: 'date', op, to: day } : { kind: 'date', op, from: day };
        },
      ),
      DatePicker(h, {
        key: `filter-date-${id}`,
        props: {
          id: `${model.id}-g${model.generation}-date-${encodeURIComponent(`filter-${id}`)}`,
          today: model.today,
          label: `${label} ${filter.op ?? 'between'}`,
          mode: isRange ? 'range' : 'single',
          presets: isRange ? dateFilterPresets(model.today) : undefined,
          value: isRange
            ? range(dayOfIso(filter.from), dayOfIso(filter.to))
            : one
              ? single(one)
              : none(),
          size: props.size,
          radius: props.radius,
          icons: props.icons,
          variant: 'ghost',
          fitLabel: true,
          typeable: true,
          placeholder: 'any day',
        },
        onEmit: {
          ValueChanged: ({ value }) => M.PickedFilterDate({ columnId: id, value }),
          TimeChanged: () => undefined,
          TimeRangeChanged: () => undefined,
          Cleared: ({ value }) => M.PickedFilterDate({ columnId: id, value }),
          OpenChanged: ({ open }) =>
            open
              ? M.OpenedPopup({ key: `date-filter-${id}` })
              : M.ClosedPopup({ key: `date-filter-${id}` }),
        },
      }),
    ];
  } else {
    const kind = filterOf(table, column);
    const options = typeof kind === 'object' ? kind.options.map(optionOf) : [];
    const picked = options.filter((option) => filter.values.includes(option.value));
    const word =
      filter.op === 'is not'
        ? filter.values.length > 1
          ? 'is none of'
          : 'is not'
        : filter.values.length > 1
          ? 'is any of'
          : 'is';
    const valueLabel = `${label} ${word} ${picked.length ? picked.map((option) => option.label).join(', ') : 'any'}`;
    const dot = (color: Color) =>
      h.span
        .class('ff-data-table-filter-dot')
        .attr('aria-hidden', 'true')
        .style({ background: color === 'gray' ? 'var(--muted-foreground)' : colors[color] });
    const items = options.map((option) => ({
      label: option.label,
      value: action({
        _tag: 'FilterChanged',
        columnId: id,
        value: {
          ...filter,
          values: filter.values.includes(option.value)
            ? filter.values.filter((v) => v !== option.value)
            : [...filter.values, option.value],
        },
      }),
    }));
    controls = [
      operator(word, filter.op ?? 'is', ['is', 'is not'], (op) => ({
        ...filter,
        op: op as 'is' | 'is not',
      })),
      SegmentMenu(h, model, props, `filter-options-${id}`, {
        label: valueLabel,
        kind: 'options',
        className: 'ff-data-table-filter-values',
        triggerAttributes: { 'data-empty': String(!picked.length) },
        items,
        selection: {
          mode: 'multiple',
          values: items
            .filter((_, index) => filter.values.includes(options[index]!.value))
            .map((item) => item.value),
        },
        itemLeading: (_, index) => {
          const color = options[index]?.color;
          return color ? dot(color) : undefined;
        },
        content:
          picked.length === 0
            ? [h.span.children('any')]
            : picked.length === 1
              ? [
                  picked[0]!.color ? dot(picked[0]!.color) : null,
                  h.span.class('ff-data-table-filter-value-text').children(picked[0]!.label),
                ]
              : [
                  h.span
                    .class('ff-data-table-filter-dots')
                    .children(
                      ...picked
                        .slice(0, 4)
                        .flatMap((option) => (option.color ? [dot(option.color)] : [])),
                    ),
                  h.span.children(`${picked.length} items`),
                ],
      }),
    ];
  }
  return h.div
    .key(id)
    .class('ff-data-table-filter')
    .onMount(RunFilterVisuals({}))
    .children(
      h.span.class('ff-data-table-filter-content').children(
        h.span.class('ff-data-table-filter-label').children(label),
        ...controls,
        Tooltip(h, {
          key: `filter-remove-${id}`,
          props: { content: 'Remove filter', radius: props.radius },
          trigger: (element) =>
            Button(h, {
              element,
              label: `Remove the ${label} filter`,
              children: Icon<Msg>('x', props.icons),
              onPress: M.ClickedRemoveFilter({ columnId: id }),
              variant: 'ghost',
              size: 'icon-compact',
              radius: props.radius,
              className: 'ff-data-table-filter-remove ff-data-table-filter-segment',
            }),
        }),
      ),
    );
}

export function FilterChips<T>(
  h: H,
  model: DataTableModel,
  props: EffectProps<T>,
  table: Engine<T>,
  actions: View.Content<Msg, Scope.Scope>,
) {
  return h.div
    .class('ff-data-table-filters')
    .attr('hidden', model.filtersHidden || !model.table.columnFilters.length ? '' : undefined)
    .children(
      ...model.table.columnFilters.map(({ id, value }) =>
        Chip(h, model, props, table, id, value as FilterValue),
      ),
      model.table.columnFilters.length
        ? ActionMenu(h, model, props, 'add-filter', {
            label: 'Add filter',
            items: filterItems(table),
            trigger: iconTrigger(h, 'Add filter', 'plus', props),
          })
        : null,
      actions,
    );
}
