import * as dt from '../../shared/data-table/classes';
import * as CellText from '../../shared/data-table/cell-text';
// The Effect UI DataTable's cell editors, as the Foldkit index.ts draws them:
// select, number (a creatable combobox when it has options), date, tags,
// links (a link until F2 or a click edits it), and text.
import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import type { Column, Row } from '@tanstack/table-core';
import type { Scope } from 'effect';
import { fromNative } from '../../shared/calendar/dates';
import { none, single } from '../../shared/calendar/selection';
import { Combobox } from '../combobox';
import { DatePicker } from '../date-picker';
import { Input } from '../input';
import { Select } from '../select';
import { Textarea } from '../textarea';
import { metaOf } from '../../shared/data-table/engine';
import { optionOf } from '../../shared/data-table/filters';
import { dateOfIso, isoDay, parsedNumber } from '../../shared/data-table/transitions';
import {
  action,
  DataTableMessage as M,
  type DataTableModel,
  type EffectProps,
} from './effect-model';

type Msg = typeof M.Type;
type H = Html.H<Msg>;

export const valueText = (value: unknown): string =>
  Array.isArray(value)
    ? value.join(', ')
    : value instanceof Date
      ? value.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : String(value ?? '');

/** The editor for an editable cell, or undefined when the cell has none. */
export function CellEditor<T>(
  h: H,
  model: DataTableModel,
  props: EffectProps<T>,
  row: Row<T>,
  column: Column<T>,
  rendered: View.Content<never> | string,
  lead: boolean,
): View.Content<Msg, Scope.Scope> | undefined {
  const editor = metaOf(column).editor;
  if (!props.editable || !editor) return undefined;
  const value = row.getValue(column.id);
  const type = typeof editor === 'string' ? editor : editor.type;
  const edited = (value: unknown) => M.UpdatedCell({ rowId: row.id, columnId: column.id, value });
  const key = JSON.stringify([row.id, column.id]);
  const label = `${column.columnDef.header ?? column.id} for row ${row.id}`;
  const opened = (name: string) => (open: boolean) =>
    open ? M.OpenedPopup({ key: `${name}-${key}` }) : M.ClosedPopup({ key: `${name}-${key}` });
  if (type === 'select' && typeof editor === 'object' && editor.type === 'select')
    return Select(h, {
      key: `select-cell-${key}`,
      props: {
        label,
        value: action({ _tag: 'CellEdited', rowId: row.id, columnId: column.id, value }),
        items: editor.options.map(optionOf).map((option) => ({
          label: option.label,
          value: action({
            _tag: 'CellEdited',
            rowId: row.id,
            columnId: column.id,
            value: option.value,
          }),
        })),
        variant: 'borderless',
        size: props.size,
        radius: props.radius,
      },
      onPick: (value) => M.PickedMenuAction({ value }),
      onOpenChange: opened('select'),
      triggerTrailing: [],
      valueContent: props.drawCell || props.renderCell ? rendered : undefined,
    });
  if (
    type === 'number' &&
    typeof editor === 'object' &&
    editor.type === 'number' &&
    editor.options?.length
  ) {
    const current = value == null ? undefined : String(value);
    const values = [
      ...new Set([...editor.options.map(String), ...(current === undefined ? [] : [current])]),
    ];
    const commit = (text: string) => {
      const parsed = parsedNumber(text);
      return parsed === undefined ? undefined : edited(parsed);
    };
    return Combobox<Msg>(h, {
      key: `number-${key}`,
      props: {
        items: values.map((value) => ({ value, label: value })),
        value: current,
        label,
        creatable: true,
        size: props.size,
        radius: props.radius,
        variant: 'borderless',
      },
      icons: props.icons,
      onPick: commit,
      onCreate: commit,
      onType: commit,
      onOpenChange: opened('number'),
    });
  }
  if (type === 'date') {
    const date =
      typeof value === 'string' ? dateOfIso(value) : value instanceof Date ? value : undefined;
    return h.div
      .attr('data-slot', 'data-table-date-editor')
      .attr('data-date-lead', lead ? '' : undefined)
      .class(lead ? dt.dateEditor : dt.dateEditorMeasured)
      .children(
        DatePicker(h, {
          key: `date-${key}`,
          props: {
            id: `${model.id}-g${model.generation}-date-${encodeURIComponent(key)}`,
            today: model.today,
            value: date && !Number.isNaN(date.getTime()) ? single(fromNative(date)) : none(),
            label,
            size: props.size,
            radius: props.radius,
            icons: props.icons,
            variant: 'ghost',
            fitLabel: !lead,
          },
          onEmit: {
            ValueChanged: ({ value }) =>
              edited(value._tag === 'Single' ? isoDay(value.date) : null),
            Cleared: () => edited(null),
            TimeChanged: () => undefined,
            TimeRangeChanged: () => undefined,
            OpenChanged: ({ open }) => opened('date')(open),
          },
        }),
      );
  }
  if (type === 'tags') {
    const settings = typeof editor === 'object' && editor.type === 'tags' ? editor : undefined;
    const values = Array.isArray(value) ? value.map(String) : [];
    return Combobox(h, {
      key: `tags-${key}`,
      props: {
        values,
        items: [...new Set([...(settings?.options ?? []), ...values])].map((value) => ({
          value,
          label: value,
        })),
        label,
        size: props.size,
        radius: props.radius,
        variant: 'borderless',
        creatable: settings?.creatable,
      },
      icons: props.icons,
      onChange: (next) => edited([...next]),
      onCreate: (query) => edited([...values, query]),
      onOpenChange: opened('tags'),
    });
  }
  if (
    type === 'text' &&
    typeof editor === 'object' &&
    editor.type === 'text' &&
    editor.link &&
    model.linkEditor !== key
  ) {
    const text = valueText(value),
      href =
        props.linkHref?.(row.original, column.id, text) ??
        (/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    return h.div
      .attr('data-slot', 'data-table-link-field')
      .class(dt.linkField)
      .attr('data-link-editor', key)
      .children(
        h.a
          .attrs({ href, 'aria-keyshortcuts': 'F2' })
          .attr('data-slot', 'data-table-link')
          .class(dt.link)
          .children(text || editor.placeholder || ''),
      );
  }
  if (type === 'text' && (model.columnLines[column.id] ?? metaOf(column).lines ?? 1) !== 1)
    return Textarea(h, {
      className: `min-h-[1lh] p-0 border-transparent bg-transparent shadow-none text-[length:inherit] leading-[inherit] ${(model.columnLines[column.id] ?? metaOf(column).lines) === 2 ? 'max-h-[2lh]' : 'max-h-[400px]'}`,
      id: `${model.id}-cell-${encodeURIComponent(key)}`,
      value: valueText(value),
      ariaLabel: label,
      onInput: edited,
      size: props.size,
      radius: props.radius,
    }).on('focus', M.FocusedEditor());
  const linkEditing = model.linkEditor === key;
  if (type === 'text') {
    // One line: raised and grown past the cell while it's typed in
    // (shared/data-table/cell-text.ts); at rest, the text cut short.
    const text = valueText(value),
      placeholder =
        typeof editor === 'object' && editor.type === 'text' ? editor.placeholder : undefined;
    const field = h.textarea
      .id(`${model.id}-cell-${encodeURIComponent(key)}`)
      .attr('data-cell-text', '')
      .class(CellText.field(props.radius))
      .attrs({ rows: '1', 'aria-label': label, placeholder })
      .value(text)
      .on('input', ({ value }) => edited(value))
      .on('focus', M.FocusedEditor());
    return h.div
      .attr('data-slot', 'data-table-cell-text')
      .class(CellText.box)
      .children(
        linkEditing ? field.on('blur', M.BlurredLinkEditor()) : field,
        h.span
          .class(CellText.rest)
          .attrs({ 'data-empty': String(!text), 'aria-hidden': 'true' })
          .children(text || placeholder || ''),
      );
  }
  return Input(h, {
    id: `${model.id}-cell-${encodeURIComponent(key)}`,
    value: valueText(value),
    type: type === 'number' ? 'number' : 'text',
    onInput: (v) => edited(type === 'number' ? (v === '' ? null : Number(v)) : v),
    ariaLabel: label,
    size: props.size,
    radius: props.radius,
    element: linkEditing
      ? h.input.on('focus', M.FocusedEditor()).on('blur', M.BlurredLinkEditor())
      : h.input.on('focus', M.FocusedEditor()),
  });
}
