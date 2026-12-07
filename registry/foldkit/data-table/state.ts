import { Effect, Option, Schema } from 'effect';
import { Command, Dom, Subscription, type Update } from 'foldkit';
import { defineMessageUnion } from 'foldkit/message';
import { DragAndDrop } from '@foldkit/ui';
import type { TableState } from '@tanstack/table-core';
import * as Dropdown from '../dropdown';
import * as ContextMenu from '../context-menu';
import * as Dialog from '../dialog';
import * as Actions from '../command-menu/dialog';
import * as Select from '../select';
import { applySelectDrag, SelectDrag } from '../../shared/data-table/select-drag';
import * as Calendar from '../calendar';
import { Day } from '../../shared/calendar/dates';
import * as DatePicker from '../date-picker';
import * as Combobox from '../combobox';
import * as Tooltip from '../tooltip';
import { dateFilterPresets } from '../../shared/data-table/filters';
import { engine } from '../../shared/data-table/engine';
import type { Options } from '../../shared/data-table/types';
import type { Props } from './view-types';
import * as T from '../../shared/data-table/transitions';
import { returnsToActionsButton, settleActionsFocus } from '../../shared/data-table/actions-focus';

// TanStack's state is plain data. Validate its boundary rather than retain an
// engine instance with closures, caches and imperative setters in the Model.
const TableStateSchema = Schema.declare<TableState>(
  (value): value is TableState =>
    typeof value === 'object' && value !== null && 'pagination' in value && 'columnSizing' in value,
);
export const Model = Schema.Struct({
  id: Schema.String,
  generation: Schema.Number,
  today: Day,
  dates: Schema.Record(Schema.String, DatePicker.Model),
  tags: Schema.Record(Schema.String, Combobox.Multi.Model),
  numbers: Schema.Record(Schema.String, Combobox.Model),
  table: TableStateSchema,
  fittedWidths: Schema.Record(Schema.String, Schema.Number),
  sizingFromSkeleton: Schema.Boolean,
  mountedRows: Schema.Array(Schema.String),
  menus: Schema.Record(Schema.String, Dropdown.Model),
  tooltips: Schema.Record(Schema.String, Tooltip.Model),
  selects: Schema.Record(Schema.String, Select.Model),
  columnLines: Schema.Record(Schema.String, Schema.Literals([1, 2, 'wrap'])),
  filtersHidden: Schema.Boolean,
  searchOpen: Schema.Boolean,
  selectionAnchor: Schema.NullOr(Schema.String),
  selectDrag: SelectDrag,
  context: Schema.NullOr(
    Schema.Struct({
      rowId: Schema.String,
      x: Schema.Number,
      y: Schema.Number,
      returnFocusId: Schema.String,
    }),
  ),
  contextMenu: ContextMenu.Model,
  confirmation: Dialog.Model,
  actions: Actions.Model,
  /** Whether a key pressed the Actions button that opened the menu. */
  actionsKeyed: Schema.Boolean,
  heldOrder: Schema.NullOr(Schema.Array(Schema.String)),
  linkEditor: Schema.NullOr(Schema.String),
  rowDrag: DragAndDrop.Model,
  columnDrag: DragAndDrop.Model,
  pendingMove: Schema.NullOr(
    Schema.Struct({
      rowIds: Schema.Array(Schema.String),
      targetId: Schema.String,
      place: Schema.Literals(['before', 'after']),
    }),
  ),
});
export type Model = typeof Model.Type;
export const Message = defineMessageUnion({
  Tooltip: {
    key: Schema.String,
    generation: Schema.optionalKey(Schema.Number),
    message: Tooltip.Message,
  },
  FilterDate: {
    key: Schema.String,
    columnId: Schema.String,
    generation: Schema.optionalKey(Schema.Number),
    message: DatePicker.Message,
  },
  Date: {
    generation: Schema.optionalKey(Schema.Number),
    key: Schema.String,
    rowId: Schema.String,
    columnId: Schema.String,
    message: DatePicker.Message,
  },
  Number: {
    key: Schema.String,
    rowId: Schema.String,
    columnId: Schema.String,
    generation: Schema.optionalKey(Schema.Number),
    message: Combobox.Message,
  },
  Tags: {
    generation: Schema.optionalKey(Schema.Number),
    key: Schema.String,
    rowId: Schema.String,
    columnId: Schema.String,
    message: Combobox.Multi.Message,
  },
  Sorted: {
    columnId: Schema.String,
    multi: Schema.Boolean,
    direction: Schema.optionalKey(Schema.Literals(['asc', 'desc', 'none'])),
  },
  Searched: { query: Schema.String, columnId: Schema.optionalKey(Schema.String) },
  SearchToggled: {},
  SearchBlurred: {},
  ContextRequested: {
    rowId: Schema.String,
    x: Schema.Number,
    y: Schema.Number,
    returnFocusId: Schema.String,
  },
  ContextMenu: { generation: Schema.optionalKey(Schema.Number), message: ContextMenu.Message },
  FocusRestored: {},
  FilterChanged: { columnId: Schema.String, value: Schema.Unknown },
  FilterRemoved: { columnId: Schema.String },
  FiltersCleared: {},
  FiltersToggled: {},
  RowSelected: {
    rowId: Schema.String,
    selected: Schema.Boolean,
    range: Schema.optionalKey(Schema.Boolean),
  },
  SelectDragStarted: { rowId: Schema.String, selected: Schema.Boolean },
  SelectDragMoved: { rowIds: Schema.Array(Schema.String) },
  SelectDragEnded: { keep: Schema.Boolean, anchorId: Schema.optionalKey(Schema.String) },
  AllSelected: { selected: Schema.Boolean },
  SelectionCleared: {},
  RowExpanded: { rowId: Schema.String, expanded: Schema.optionalKey(Schema.Boolean) },
  PageChanged: { page: Schema.Number },
  PageSizeChanged: { size: Schema.Number },
  ColumnShown: { columnId: Schema.String, visible: Schema.Boolean },
  ColumnPinned: { columnId: Schema.String, side: Schema.Literals(['left', 'right', 'none']) },
  ColumnMoved: { columnId: Schema.String, direction: Schema.Literals([-1, 1]) },
  ColumnResized: { columnId: Schema.String, width: Schema.Number },
  RowsAdmitted: { ids: Schema.Array(Schema.String) },
  ColumnsMeasured: {
    generation: Schema.Number,
    size: Schema.optionalKey(Schema.Literals(['default', 'compact'])),
    key: Schema.String,
    widths: Schema.Record(Schema.String, Schema.Number),
  },
  ColumnReset: { columnId: Schema.String },
  ColumnLinesChanged: { columnId: Schema.String, lines: Schema.Literals([1, 2, 'wrap']) },
  Menu: {
    generation: Schema.optionalKey(Schema.Number),
    key: Schema.String,
    message: Dropdown.Message,
  },
  Select: {
    generation: Schema.optionalKey(Schema.Number),
    key: Schema.String,
    message: Select.Message,
  },
  EditStarted: {},
  LinkEditStarted: { rowId: Schema.String, columnId: Schema.String },
  LinkEditEnded: {},
  EditEnded: {},
  CellEdited: { rowId: Schema.String, columnId: Schema.String, value: Schema.Unknown },
  RowActivated: { rowId: Schema.String },
  RowAction: { rowId: Schema.String, action: Schema.String },
  SelectionAction: { action: Schema.String },
  RowDrag: { generation: Schema.optionalKey(Schema.Number), message: DragAndDrop.Message },
  ColumnDrag: { generation: Schema.optionalKey(Schema.Number), message: DragAndDrop.Message },
  RowMoved: { rowId: Schema.String, direction: Schema.Literals([-1, 1]) },
  Actions: { message: Actions.Message },
  /** `keyed`: Enter or Space on the Actions button (not a click or ⌘K). */
  ActionsOpened: { keyed: Schema.optionalKey(Schema.Boolean) },
  ConfirmDialog: { message: Dialog.Message },
  MoveConfirmed: {},
  MoveCancelled: {},
  Undo: {},
  Redo: {},
  Synced: {},
  Unmounted: {},
});
export type Message = typeof Message.Type;
export const OutMessage = defineMessageUnion({
  CellEdited: { rowId: Schema.String, columnId: Schema.String, value: Schema.Unknown },
  RowActivated: { rowId: Schema.String },
  RowAction: { rowId: Schema.String, action: Schema.String },
  RequestedQuery: {
    sorting: Schema.Array(Schema.Struct({ id: Schema.String, desc: Schema.Boolean })),
    pageIndex: Schema.Number,
    pageSize: Schema.Number,
  },
  SelectionAction: { rowIds: Schema.Array(Schema.String), action: Schema.String },
  RowsReordered: {
    rowIds: Schema.Array(Schema.String),
    targetId: Schema.String,
    place: Schema.Literals(['before', 'after']),
  },
  Undo: {},
  Redo: {},
});
export type OutMessage = typeof OutMessage.Type;
export function init<T>(options: Options<T> & { readonly id: string }): Model {
  return {
    id: options.id,
    generation: 0,
    today: Calendar.fromNative(new Date()),
    dates: {},
    tags: {},
    numbers: {},
    table: engine(options).initialState,
    fittedWidths: {},
    sizingFromSkeleton: false,
    mountedRows: [],
    menus: {},
    tooltips: {},
    selects: {},
    columnLines: {},
    filtersHidden: options.filtersHidden ?? false,
    searchOpen: false,
    selectionAnchor: null,
    selectDrag: null,
    context: null,
    contextMenu: ContextMenu.init({ id: `${options.id}-context` }),
    confirmation: Dialog.init({ id: `${options.id}-confirm-move` }),
    actions: Actions.init({ id: `${options.id}-selection-actions` }),
    actionsKeyed: false,
    heldOrder: null,
    linkEditor: null,
    rowDrag: DragAndDrop.init({ id: `${options.id}-rows`, activationThreshold: 4 }),
    columnDrag: DragAndDrop.init({
      id: `${options.id}-columns`,
      orientation: 'Horizontal',
      activationThreshold: 4,
    }),
    pendingMove: null,
  };
}
export const menuModel = (model: Model, key: string) =>
  model.menus[key] ??
  Dropdown.init({ id: `${model.id}-g${model.generation}-menu-${encodeURIComponent(key)}` });
export const selectModel = (model: Model, key: string) =>
  model.selects[key] ??
  Select.init({ id: `${model.id}-g${model.generation}-select-${encodeURIComponent(key)}` });
export const tooltipModel = (model: Model, key: string) =>
  model.tooltips[key] ??
  Tooltip.init({ id: `${model.id}-g${model.generation}-tip-${encodeURIComponent(key)}` });
export const action = (message: Message): string => JSON.stringify(message);
export const rowSubscriptions = Subscription.lift({
  rowPointer: DragAndDrop.subscriptions.documentPointer,
  rowEscape: DragAndDrop.subscriptions.documentEscape,
  rowKeyboard: DragAndDrop.subscriptions.documentKeyboard,
})<Model, Message>({
  read: (model) => Option.some(model.rowDrag),
  toParentMessage: (message) => Message.RowDrag({ message }),
});
export const columnSubscriptions = Subscription.lift({
  columnPointer: DragAndDrop.subscriptions.documentPointer,
  columnEscape: DragAndDrop.subscriptions.documentEscape,
  columnKeyboard: DragAndDrop.subscriptions.documentKeyboard,
})<Model, Message>({
  read: (model) => Option.some(model.columnDrag),
  toParentMessage: (message) => Message.ColumnDrag({ message }),
});
export const subscriptions = Subscription.aggregate(rowSubscriptions, columnSubscriptions);

/** Once the actions menu closes, sends focus that returns to the Actions
 * button on to the table's row (see actions-focus.ts). */
export const SettleActionsFocus = Command.define('DataTable.SettleActionsFocus', {
  args: { id: Schema.String },
  messages: [Message.FocusRestored],
  execute: ({ id }) =>
    Effect.sync(() => {
      settleActionsFocus(id);
      return Message.FocusRestored();
    }),
});

export const RestoreFocus = Command.define('DataTable.RestoreFocus', {
  args: { id: Schema.String },
  messages: [Message.FocusRestored],
  execute: ({ id }) =>
    Dom.focus(`#${CSS.escape(id)}`).pipe(
      Effect.catch(() => Effect.void),
      Effect.as(Message.FocusRestored()),
    ),
});

export function update<T>(
  model: Model,
  message: Message,
  props: Props<T>,
): Update.ReturnWithOutMessage<Model, Message, OutMessage> {
  if (
    'generation' in message &&
    message.generation !== undefined &&
    message.generation !== model.generation
  )
    return { model };
  let next = model;
  const table = engine(props, model.table, (state) => {
    next = { ...next, table: state };
  });
  const selected = () => T.selectedLeafIds(table);
  const move = (
    rowIds: readonly string[],
    targetId: string,
    place: 'before' | 'after',
  ): Update.ReturnWithOutMessage<Model, Message, OutMessage> => {
    if (!T.canMoveRows(table, props.reorderRows, { rowIds, targetId, place }))
      return { model: next };
    const pendingMove = { rowIds: [...rowIds], targetId, place };
    if (table.getState().sorting.length) {
      const result = Dialog.update(model.confirmation, Dialog.Message.RequestedOpen());
      return {
        model: { ...next, pendingMove, confirmation: result.model },
        commands: result.commands?.map((command) =>
          Command.mapMessage(command, (message) => Message.ConfirmDialog({ message })),
        ),
      };
    }
    return { model: next, outMessage: OutMessage.RowsReordered(pendingMove) };
  };
  switch (message._tag) {
    case 'Tooltip': {
      const result = Tooltip.update(tooltipModel(model, message.key), message.message);
      return {
        model: { ...model, tooltips: { ...model.tooltips, [message.key]: result.model } },
        commands: result.commands?.map((command) =>
          Command.mapMessage(command, (child) =>
            Message.Tooltip({ generation: model.generation, key: message.key, message: child }),
          ),
        ),
      };
    }
    case 'FocusRestored':
      return { model };
    case 'ContextRequested': {
      if (!props.rowActions?.length || !table.getCoreRowModel().rowsById[message.rowId])
        return { model };
      const result = ContextMenu.update(
        model.contextMenu,
        ContextMenu.Message.Requested({
          x: message.x,
          y: message.y,
          triggerId: `${model.id}-row-${message.rowId}`,
          targetValue: message.rowId,
          returnFocusId: message.returnFocusId,
        }),
        { items: props.rowActions },
      );
      return {
        model: { ...model, context: message, contextMenu: result.model },
        commands: result.commands?.map((command) =>
          Command.mapMessage(command, (message) =>
            Message.ContextMenu({ generation: model.generation, message }),
          ),
        ),
      };
    }
    case 'ContextMenu': {
      const result = ContextMenu.update(model.contextMenu, message.message, {
        items: props.rowActions ?? [],
      });
      const commands =
        result.commands?.map((command) =>
          Command.mapMessage(command, (message) =>
            Message.ContextMenu({ generation: model.generation, message }),
          ),
        ) ?? [];
      const selected = result.outMessages?.find((out) => out._tag === 'Selected');
      return {
        model: { ...model, contextMenu: result.model },
        commands,
        ...(selected?._tag === 'Selected' && model.context
          ? {
              outMessage: OutMessage.RowAction({
                rowId: model.context.rowId,
                action: selected.value,
              }),
            }
          : {}),
      };
    }

    case 'FilterDate': {
      const filter = T.dateFilterOf(table, message.columnId);
      if (!filter) return { model };
      const fromDate = T.dateOfIso(filter.from),
        toDate = T.dateOfIso(filter.to);
      const from = fromDate && Calendar.fromNative(fromDate);
      const to = toDate && Calendar.fromNative(toDate);
      const result = DatePicker.update(dateModel(model, message.key), message.message, {
        typeable: true,
        mode: !filter.op || filter.op === 'between' ? 'range' : 'single',
        presets: !filter.op || filter.op === 'between' ? dateFilterPresets(model.today) : undefined,
        controlled: true,
        value:
          !filter.op || filter.op === 'between'
            ? Calendar.range(from, to)
            : (filter.op === 'before' ? to : from)
              ? Calendar.single((filter.op === 'before' ? to : from)!)
              : Calendar.none(),
      });
      next = { ...model, dates: { ...model.dates, [message.key]: result.model } };
      if (result.outMessage?._tag === 'ValueChanged') {
        const selected = result.outMessage.value;
        T.pickDateFilter(
          table,
          message.columnId,
          selected._tag === 'Range'
            ? {
                kind: 'range',
                from: Option.getOrUndefined(selected.from),
                to: Option.getOrUndefined(selected.to),
              }
            : { kind: 'single', day: selected._tag === 'Single' ? selected.date : undefined },
        );
      }
      return {
        model: next,
        commands: result.commands?.map((command) =>
          Command.mapMessage(command, (child) =>
            Message.FilterDate({
              key: message.key,
              columnId: message.columnId,
              generation: model.generation,
              message: child,
            }),
          ),
        ),
      };
    }
    case 'Date': {
      const child = dateModel(model, message.key);
      const row = table.getCoreRowModel().rowsById[message.rowId];
      const raw = row?.getValue(message.columnId);
      const date = typeof raw === 'string' ? T.dateOfIso(raw) : undefined;
      const value = date ? Calendar.single(Calendar.fromNative(date)) : Calendar.none();
      const result = DatePicker.update(child, message.message, { controlled: true, value });
      const base = { ...model, dates: { ...model.dates, [message.key]: result.model } };
      const commands = result.commands?.map((command) =>
        Command.mapMessage(command, (child) =>
          Message.Date({
            generation: model.generation,
            key: message.key,
            rowId: message.rowId,
            columnId: message.columnId,
            message: child,
          }),
        ),
      );
      const out = result.outMessage;
      const day =
        out?._tag === 'ValueChanged' && out.value._tag === 'Single' ? out.value.date : undefined;
      return {
        model: base,
        commands,
        ...(out?._tag === 'ValueChanged'
          ? {
              outMessage: OutMessage.CellEdited({
                rowId: message.rowId,
                columnId: message.columnId,
                value: day ? T.isoDay(day) : null,
              }),
            }
          : {}),
      };
    }
    case 'Number': {
      const choices = T.numberChoices(table, message.rowId, message.columnId);
      if (!choices || !props.editable) return { model };
      const { value, items } = choices,
        old = numberModel(model, message.key);
      const result = Combobox.update(old, message.message, items, { value, creatable: true });
      const picked =
        result.outMessage?._tag === 'Selected'
          ? result.outMessage.value
          : result.outMessage?._tag === 'Created'
            ? result.outMessage.query
            : result.model.query !== old.query
              ? result.model.query
              : undefined;
      const parsed = picked === undefined ? undefined : T.parsedNumber(picked);
      return {
        model: { ...model, numbers: { ...model.numbers, [message.key]: result.model } },
        commands: result.commands?.map((command) =>
          Command.mapMessage(command, (child) =>
            Message.Number({
              key: message.key,
              rowId: message.rowId,
              columnId: message.columnId,
              generation: model.generation,
              message: child,
            }),
          ),
        ),
        ...(parsed !== undefined
          ? {
              outMessage: OutMessage.CellEdited({
                rowId: message.rowId,
                columnId: message.columnId,
                value: parsed,
              }),
            }
          : {}),
      };
    }
    case 'Tags': {
      const choices = T.tagChoices(table, message.rowId, message.columnId);
      if (!choices) return { model };
      const { values, items, creatable } = choices;
      const result = Combobox.Multi.update(
        tagsModel(model, message.key),
        message.message,
        items,
        values,
        { creatable },
      );
      const out = result.outMessage;
      return {
        model: { ...model, tags: { ...model.tags, [message.key]: result.model } },
        commands: result.commands?.map((command) =>
          Command.mapMessage(command, (child) =>
            Message.Tags({
              generation: model.generation,
              key: message.key,
              rowId: message.rowId,
              columnId: message.columnId,
              message: child,
            }),
          ),
        ),
        ...(out && out._tag !== 'RequestedInputValue'
          ? {
              outMessage: OutMessage.CellEdited({
                rowId: message.rowId,
                columnId: message.columnId,
                value: out._tag === 'Changed' ? out.values : [...values, out.query],
              }),
            }
          : {}),
      };
    }

    case 'Menu': {
      const child = menuModel(model, message.key);
      const result = Dropdown.update(child, message.message, {
        selection:
          message.key === 'columns' || message.key.startsWith('filter-options-')
            ? 'multiple'
            : undefined,
      });
      const base =
        result.model === child
          ? model
          : { ...model, menus: { ...model.menus, [message.key]: result.model } };
      const commands = result.commands?.map((command) =>
        Command.mapMessage(command, (child) =>
          Message.Menu({ generation: model.generation, key: message.key, message: child }),
        ),
      );
      if (result.outMessage?._tag !== 'Selected') return { model: base, commands };
      const selectedMessage = Schema.decodeUnknownSync(Message)(
        JSON.parse(result.outMessage.value),
      );
      const handled = update(base, selectedMessage, props);
      return { ...handled, commands: [...(commands ?? []), ...(handled.commands ?? [])] };
    }
    case 'Select': {
      const child = selectModel(model, message.key);
      const result = Select.update(child, message.message);
      const base =
        result.model === child
          ? model
          : { ...model, selects: { ...model.selects, [message.key]: result.model } };
      const commands = result.commands?.map((command) =>
        Command.mapMessage(command, (child) =>
          Message.Select({ generation: model.generation, key: message.key, message: child }),
        ),
      );
      if (result.outMessage?._tag !== 'Selected') return { model: base, commands };
      const value = result.outMessage.value;
      const selectedMessage =
        message.key === 'page-size'
          ? Message.PageSizeChanged({ size: Number(value) })
          : Schema.decodeUnknownSync(Message)(JSON.parse(value));
      const handled = update(base, selectedMessage, props);
      return { ...handled, commands: [...(commands ?? []), ...(handled.commands ?? [])] };
    }
    case 'Sorted':
      T.sort(table, message.columnId, message.multi, message.direction);
      break;
    case 'Searched':
      T.search(table, message.query, message.columnId);
      break;
    case 'SearchToggled':
      return {
        model: { ...model, searchOpen: !model.searchOpen },
        commands: model.searchOpen
          ? []
          : [RestoreFocus({ id: `${model.id}-g${model.generation}-search` })],
      };
    case 'SearchBlurred':
      return { model: { ...model, searchOpen: false } };
    case 'FilterChanged':
      next = { ...next, filtersHidden: false };
      T.setFilter(table, message.columnId, message.value);
      break;
    case 'FilterRemoved':
      T.removeFilter(table, message.columnId);
      break;
    case 'FiltersCleared':
      T.clearFilters(table);
      break;
    case 'FiltersToggled':
      return { model: { ...model, filtersHidden: !model.filtersHidden } };
    case 'RowSelected': {
      // Select first: the engine writes the selection into `next`.
      const selectionAnchor = T.selectRow(
        table,
        model.selectionAnchor,
        message.rowId,
        message.selected,
        message.range,
      );
      next = { ...next, selectionAnchor };
      break;
    }
    case 'SelectDragStarted':
    case 'SelectDragMoved':
    case 'SelectDragEnded': {
      const result = applySelectDrag(table, model.selectDrag, message);
      next = {
        ...next,
        selectDrag: result.drag,
        ...(result.anchor ? { selectionAnchor: result.anchor } : {}),
      };
      break;
    }
    case 'AllSelected':
      T.selectAll(table, message.selected);
      break;
    case 'SelectionCleared':
      T.clearSelection(table);
      next = { ...next, selectionAnchor: null };
      break;
    case 'RowExpanded':
      T.expandRow(table, message.rowId, message.expanded);
      break;
    case 'PageChanged':
      T.setPage(table, message.page);
      break;
    case 'PageSizeChanged':
      T.setPageSize(table, message.size);
      break;
    case 'ColumnShown':
      T.showColumn(table, message.columnId, message.visible);
      break;
    case 'ColumnPinned':
      T.pinColumn(table, message.columnId, message.side);
      break;
    case 'ColumnMoved':
      T.moveColumn(table, message.columnId, message.direction);
      break;
    case 'RowsAdmitted':
      return { model: { ...model, mountedRows: message.ids } };
    case 'ColumnsMeasured': {
      const measured = T.measureColumns(table, props, model, message);
      if (!measured) return { model };
      if (Object.keys(measured).length) next = { ...next, ...measured };
      break;
    }
    case 'ColumnResized':
      T.resizeColumn(table, message.columnId, message.width);
      break;
    case 'ColumnReset':
      T.resetColumn(table, message.columnId);
      break;
    case 'ColumnLinesChanged':
      return {
        model: {
          ...model,
          columnLines: { ...model.columnLines, [message.columnId]: message.lines },
        },
      };
    case 'LinkEditStarted': {
      if (!props.editable || !table.getCoreRowModel().rowsById[message.rowId]) return { model };
      const key = JSON.stringify([message.rowId, message.columnId]);
      return {
        model: {
          ...model,
          linkEditor: key,
          heldOrder: model.heldOrder ?? table.getRowModel().rows.map((r) => r.id),
        },
        commands: [RestoreFocus({ id: `${model.id}-cell-${encodeURIComponent(key)}` })],
      };
    }
    case 'LinkEditEnded':
      return { model: { ...model, linkEditor: null } };
    case 'EditStarted':
      return {
        model: model.heldOrder
          ? model
          : { ...model, heldOrder: table.getRowModel().rows.map((row) => row.id) },
      };
    case 'EditEnded':
      return {
        model:
          Object.values(model.selects).some((m) => m.listbox.isOpen) ||
          Object.values(model.dates).some((m) => m.popover.isOpen) ||
          Object.values(model.tags).some((m) => m.combo.isOpen) ||
          Object.values(model.numbers).some((m) => m.combo.isOpen)
            ? model
            : { ...model, heldOrder: null },
      };
    case 'CellEdited':
      return T.canEditCell(table, props.editable, message.rowId, message.columnId)
        ? { model, outMessage: OutMessage.CellEdited(message) }
        : { model };
    case 'RowActivated':
      return props.rowClickable
        ? { model, outMessage: OutMessage.RowActivated(message) }
        : { model };
    case 'RowAction':
      return { model, outMessage: OutMessage.RowAction(message) };
    case 'SelectionAction':
      return {
        model,
        outMessage: OutMessage.SelectionAction({ rowIds: selected(), action: message.action }),
      };
    case 'RowDrag': {
      const result = DragAndDrop.update(model.rowDrag, message.message);
      next = { ...model, rowDrag: result.model };
      const commands = result.commands?.map((command) =>
        Command.mapMessage(command, (message) =>
          Message.RowDrag({ generation: model.generation, message }),
        ),
      );
      if (
        result.outMessage?._tag !== 'Reordered' ||
        result.outMessage.toContainerId !== model.rowDrag.id ||
        result.outMessage.fromContainerId !== model.rowDrag.id
      )
        return { model: next, commands };
      const drop = T.rowDropFor(
        table,
        model.heldOrder,
        result.outMessage,
        model.rowDrag.dragState._tag === 'KeyboardDragging',
        (rowId) => `${model.id}-row-${encodeURIComponent(rowId)}`,
      );
      if (!drop) return { model: next, commands };
      const moved = move(drop.rowIds, drop.targetId, drop.place);
      return { ...moved, commands: [...(commands ?? []), ...(moved.commands ?? [])] };
    }
    case 'ColumnDrag': {
      const result = DragAndDrop.update(model.columnDrag, message.message);
      next = { ...model, columnDrag: result.model };
      const commands = result.commands?.map((command) =>
        Command.mapMessage(command, (message) =>
          Message.ColumnDrag({ generation: model.generation, message }),
        ),
      );
      if (
        result.outMessage?._tag === 'Reordered' &&
        result.outMessage.toContainerId === model.columnDrag.id &&
        result.outMessage.fromContainerId === model.columnDrag.id
      )
        T.dropColumn(
          table,
          result.outMessage,
          model.columnDrag.dragState._tag === 'KeyboardDragging',
          (columnId) => `${model.id}-column-${encodeURIComponent(columnId)}`,
        );
      return { model: next, commands };
    }
    case 'RowMoved': {
      const target = T.rowMoveFor(table, model.heldOrder, message.rowId, message.direction);
      return target ? move(target.rowIds, target.targetId, target.place) : { model };
    }
    case 'ActionsOpened':
      return selected().length && props.selectionActions?.length
        ? update(
            { ...model, actionsKeyed: !!message.keyed },
            Message.Actions({ message: Actions.Message.Opened() }),
            props,
          )
        : { model };
    case 'Actions': {
      const result = Actions.update(model.actions, message.message, {
        items: props.selectionActions ?? [],
      });
      const closed = model.actions.dialog.isOpen && !result.model.dialog.isOpen;
      return {
        model: { ...model, actions: result.model },
        commands: [
          ...(result.commands ?? []).map((command) =>
            Command.mapMessage(command, (message) => Message.Actions({ message })),
          ),
          ...(closed && !returnsToActionsButton(model.actionsKeyed)
            ? [SettleActionsFocus({ id: model.id })]
            : []),
        ],
        ...(result.outMessage?._tag === 'Selected'
          ? {
              outMessage: OutMessage.SelectionAction({
                rowIds: selected(),
                action: result.outMessage.value,
              }),
            }
          : {}),
      };
    }
    case 'ConfirmDialog': {
      const result = Dialog.update(model.confirmation, message.message);
      return {
        model: {
          ...model,
          confirmation: result.model,
          pendingMove: result.outMessage?._tag === 'Closed' ? null : model.pendingMove,
        },
        commands: result.commands?.map((command) =>
          Command.mapMessage(command, (message) => Message.ConfirmDialog({ message })),
        ),
      };
    }
    case 'MoveConfirmed': {
      if (!model.pendingMove) return { model };
      table.resetSorting(true);
      const closing = update(
        { ...next, pendingMove: null },
        Message.ConfirmDialog({ message: Dialog.Message.RequestedClose() }),
        props,
      );
      return { ...closing, outMessage: OutMessage.RowsReordered(model.pendingMove) };
    }
    case 'MoveCancelled':
      return update(
        { ...model, pendingMove: null },
        Message.ConfirmDialog({ message: Dialog.Message.RequestedClose() }),
        props,
      );
    case 'Undo':
      return { model, outMessage: OutMessage.Undo() };
    case 'Redo':
      return { model, outMessage: OutMessage.Redo() };
    case 'Synced':
      T.syncPage(table, model.table.pagination.pageIndex);
      break;
    case 'Unmounted':
      return {
        model: {
          ...model,
          heldOrder: null,
          generation: model.generation + 1,
          dates: {},
          tags: {},
          numbers: {},
          context: null,
          contextMenu: ContextMenu.init({ id: `${model.id}-g${model.generation + 1}-context` }),
          pendingMove: null,
          menus: {},
          tooltips: {},
          selects: {},
          rowDrag: DragAndDrop.init({ id: model.rowDrag.id }),
          columnDrag: DragAndDrop.init({ id: model.columnDrag.id, orientation: 'Horizontal' }),
        },
      };
  }
  if (
    props.manual &&
    (message._tag === 'Sorted' ||
      message._tag === 'PageChanged' ||
      message._tag === 'PageSizeChanged')
  ) {
    const { sorting, pagination } = table.getState();
    return { model, outMessage: OutMessage.RequestedQuery({ sorting, ...pagination }) };
  }
  return { model: next };
}

export { moveRows } from '../../shared/data-table/transitions';

export const dateModel = (model: Model, key: string) =>
  model.dates[key] ??
  DatePicker.init({
    id: `${model.id}-g${model.generation}-date-${encodeURIComponent(key)}`,
    today: model.today,
  });
export const tagsModel = (model: Model, key: string) =>
  model.tags[key] ??
  Combobox.Multi.init({ id: `${model.id}-g${model.generation}-tags-${encodeURIComponent(key)}` });

export const numberModel = (model: Model, key: string) =>
  model.numbers[key] ??
  Combobox.init({ id: `${model.id}-g${model.generation}-number-${encodeURIComponent(key)}` });
