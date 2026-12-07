// The Effect UI DataTable's Model, messages, events and update. The table's
// state is TanStack's, changed through the neutral transitions; the child
// components (menus, selects, pickers, tooltips) own their own state, so
// unlike the Foldkit Model this one keeps no per-key submodels.
import type { Html } from '@effect/ui/html';
import { UiSchema, type View } from '@effect/ui';
import { Schema } from 'effect';
import type { TableState } from '@tanstack/table-core';
import { Day, fromNative } from '../../shared/calendar/dates';
import { Selection } from '../../shared/calendar/selection';
import { initDrag, DragModel, stepDrag, type DragEvent } from '../../shared/drag-and-drop/machine';
import { engine } from '../../shared/data-table/engine';
import type { TableEvent } from '../../shared/data-table/behaviour';
import { applySelectDrag, SelectDrag } from '../../shared/data-table/select-drag';
import * as T from '../../shared/data-table/transitions';
import type { ColumnLines, FilterValue, Props, RowMove } from '../../shared/data-table/types';

/** Props as the Effect port takes them: cells and slots are Effect content. */
export interface EffectProps<T = unknown> extends Props<T, View.Content<never>> {
  readonly drawCell?: (h: Html.H<never>, row: T, columnId: string) => View.Content<never> | string;
}

const TableStateSchema = Schema.declare<TableState>(
  (value): value is TableState =>
    typeof value === 'object' && value !== null && 'pagination' in value && 'columnSizing' in value,
);
const Lines = Schema.Literals([1, 2, 'wrap']);
const Move = Schema.Struct({
  rowIds: Schema.Array(Schema.String),
  targetId: Schema.String,
  place: Schema.Literals(['before', 'after']),
});

export const DataTableModel = Schema.Struct({
  id: Schema.String,
  /** Part of child ids, as in the Foldkit port, so the DOM matches. */
  generation: Schema.Number,
  today: Day,
  table: TableStateSchema,
  fittedWidths: Schema.Record(Schema.String, Schema.Number),
  sizingFromSkeleton: Schema.Boolean,
  mountedRows: Schema.Array(Schema.String),
  columnLines: Schema.Record(Schema.String, Lines),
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
  /** Menus, selects and pickers open now, by key: an open header menu holds
   * its header's fill, and an open editor holds the row order. */
  open: Schema.Record(Schema.String, Schema.Boolean),
  heldOrder: Schema.NullOr(Schema.Array(Schema.String)),
  linkEditor: Schema.NullOr(Schema.String),
  rowDrag: DragModel,
  columnDrag: DragModel,
  pendingMove: Schema.NullOr(Move),
  confirmOpen: Schema.Boolean,
  actionsOpen: Schema.Boolean,
  /** Whether a key pressed the Actions button that opened the menu. */
  actionsKeyed: Schema.Boolean,
  /** Counts context requests: each mounts a fresh menu at its point. */
  contextRequest: Schema.Number,
});
export type DataTableModel = typeof DataTableModel.Type;

/** A change to the table, as plain data: what a menu row carries as its
 * value (JSON), and what the native runtime reports. The shapes are the
 * Foldkit DataTable messages'. */
export type TableAction =
  | { readonly _tag: 'PageChanged'; readonly page: number }
  | { readonly _tag: 'PageSizeChanged'; readonly size: number }
  | TableEvent
  | {
      readonly _tag: 'Sorted';
      readonly columnId: string;
      readonly multi: boolean;
      readonly direction?: 'asc' | 'desc' | 'none';
    }
  | { readonly _tag: 'FilterChanged'; readonly columnId: string; readonly value: unknown }
  | { readonly _tag: 'FilterRemoved'; readonly columnId: string }
  | { readonly _tag: 'FiltersCleared' }
  | { readonly _tag: 'ColumnShown'; readonly columnId: string; readonly visible: boolean }
  /** The Columns menu's rows: they toggle against the current state, so a
   * row's value (and key) stays put while the menu stays open. */
  | { readonly _tag: 'ColumnShownToggled'; readonly columnId: string }
  | { readonly _tag: 'ColumnWrapToggled'; readonly columnId: string }
  | {
      readonly _tag: 'ColumnPinned';
      readonly columnId: string;
      readonly side: 'left' | 'right' | 'none';
    }
  | { readonly _tag: 'ColumnLinesChanged'; readonly columnId: string; readonly lines: ColumnLines }
  | { readonly _tag: 'ColumnReset'; readonly columnId: string }
  | { readonly _tag: 'RowAction'; readonly rowId: string; readonly action: string }
  | {
      readonly _tag: 'CellEdited';
      readonly rowId: string;
      readonly columnId: string;
      readonly value: unknown;
    };
/** A menu row's value for an action. */
export const action = (act: TableAction): string => JSON.stringify(act);

import type { ViewState } from '../../shared/data-table/views';
const Opaque = <A>() => Schema.declare((_: unknown): _ is A => true);

export const DataTableMessage = UiSchema.TaggedEnum({
  /** The native runtime's report, or a menu row's action. */
  ReportedTable: { action: Opaque<TableAction>() },
  PickedMenuAction: { value: Schema.String },
  ToggledAllRows: { selected: Schema.Boolean },
  ToggledRow: { rowId: Schema.String, selected: Schema.Boolean },
  UpdatedSearch: { query: Schema.String },
  ClickedSearch: {},
  BlurredSearch: {},
  ClickedFilters: {},
  ClickedRemoveFilter: { columnId: Schema.String },
  PickedFilterDate: { columnId: Schema.String, value: Selection },
  ClickedClearFilters: {},
  PickedPageSize: { size: Schema.String },
  ClickedPage: { page: Schema.Number },
  ClickedClearSelection: {},
  PressedSelectionKey: { key: Schema.String, command: Schema.Boolean },
  ClickedSelectionActions: {},
  /** Enter or Space on the Actions button. */
  KeyedSelectionActions: {},
  OpenedPopup: { key: Schema.String },
  ClosedPopup: { key: Schema.String },
  FocusedEditor: {},
  BlurredLinkEditor: {},
  UpdatedCell: { rowId: Schema.String, columnId: Schema.String, value: Opaque<unknown>() },
  MovedDrag: { which: Schema.Literals(['row', 'column']), event: Opaque<DragEvent>() },
  ClickedConfirmMove: {},
  ClickedCancelMove: {},
  RequestedCloseConfirm: {},
  /** The confirm dialog has no trigger; the move flow opens it. */
  RequestedOpenConfirm: {},
  RequestedCloseActions: {},
  PickedSelectionAction: { value: Schema.String },
  PickedContextAction: { value: Schema.String },
  RequestedCloseContext: {},
  ChangedData: {},
  /** The parent's `request` changed revision: apply it. */
  AppliedRequest: {},
  /** The table's view state changed: report it. */
  ReportedState: {},
});
export type DataTableMessage = typeof DataTableMessage.Type;

export const DataTableEvents = UiSchema.TaggedEnum({
  CellEdited: { rowId: Schema.String, columnId: Schema.String, value: Opaque<unknown>() },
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
  /** The table's view state (sort, filters, visibility, order, search, line
   * clamps) and page size, on mount and whenever they change: a parent
   * saving views captures them from here. */
  StateChanged: { view: Opaque<ViewState>(), pageSize: Schema.Number },
  /** The reader showed or hid the filter chips with the Filters button. */
  FiltersHiddenChanged: { hidden: Schema.Boolean },
});
export type DataTableEvents = typeof DataTableEvents.Type;

export const rowItemId = (id: string, rowId: string) => `${id}-row-${encodeURIComponent(rowId)}`;
export const columnItemId = (id: string, columnId: string) =>
  `${id}-column-${encodeURIComponent(columnId)}`;

export function initModel<T>(props: EffectProps<T>, id: string): DataTableModel {
  return {
    id,
    generation: 0,
    today: fromNative(new Date()),
    table: engine(props).initialState,
    fittedWidths: {},
    sizingFromSkeleton: false,
    mountedRows: [],
    columnLines: {},
    filtersHidden: props.filtersHidden ?? false,
    searchOpen: false,
    selectionAnchor: null,
    selectDrag: null,
    context: null,
    open: {},
    heldOrder: null,
    linkEditor: null,
    rowDrag: initDrag({ id: `${id}-rows`, activationThreshold: 4 }),
    columnDrag: initDrag({
      id: `${id}-columns`,
      orientation: 'Horizontal',
      activationThreshold: 4,
    }),
    pendingMove: null,
    confirmOpen: false,
    actionsOpen: false,
    actionsKeyed: false,
    contextRequest: 0,
  };
}

/** What applying an action asks for besides the next Model. */
export interface Applied {
  readonly model: DataTableModel;
  readonly emit?: DataTableEvents;
  /** Focus this element id after the render. */
  readonly focus?: string;
  /** Steps of a drag, for the caller to run their Commands. */
  readonly drag?: {
    readonly which: 'row' | 'column';
    readonly step: ReturnType<typeof stepDrag>;
  };
}

/** The table as the view draws it: fitted widths stand in for sizing when
 * columns don't resize. */
export const drawnState = <T>(model: DataTableModel, props: EffectProps<T>) =>
  props.resizeColumns
    ? model.table
    : { ...model.table, columnSizing: { ...model.table.columnSizing, ...model.fittedWidths } };

/** Applies one action, as the Foldkit update's switch does. */
export function apply<T>(model: DataTableModel, props: EffectProps<T>, act: TableAction): Applied {
  let next = model;
  const table = engine(props, model.table, (state) => {
    next = { ...next, table: state };
  });
  const move = (target: RowMove): Applied => {
    if (!T.canMoveRows(table, props.reorderRows, target)) return { model: next };
    if (table.getState().sorting.length)
      return {
        model: {
          ...next,
          pendingMove: { ...target, rowIds: [...target.rowIds] },
          confirmOpen: true,
        },
      };
    return {
      model: next,
      emit: DataTableEvents.RowsReordered({ ...target, rowIds: [...target.rowIds] }),
    };
  };
  switch (act._tag) {
    case 'PageChanged':
      T.setPage(table, act.page);
      break;
    case 'PageSizeChanged':
      T.setPageSize(table, act.size);
      break;
    case 'Sorted':
      T.sort(table, act.columnId, act.multi, act.direction);
      break;
    case 'FilterChanged':
      next = { ...next, filtersHidden: false };
      T.setFilter(table, act.columnId, act.value);
      break;
    case 'FilterRemoved':
      T.removeFilter(table, act.columnId);
      break;
    case 'FiltersCleared':
      T.clearFilters(table);
      break;
    case 'SelectionCleared':
      T.clearSelection(table);
      next = { ...next, selectionAnchor: null };
      break;
    case 'RowSelected': {
      const selectionAnchor = T.selectRow(
        table,
        model.selectionAnchor,
        act.rowId,
        act.selected,
        act.range,
      );
      next = { ...next, selectionAnchor };
      break;
    }
    case 'SelectDragStarted':
    case 'SelectDragMoved':
    case 'SelectDragEnded': {
      const result = applySelectDrag(table, model.selectDrag, act);
      next = {
        ...next,
        selectDrag: result.drag,
        ...(result.anchor ? { selectionAnchor: result.anchor } : {}),
      };
      break;
    }
    case 'RowExpanded':
      T.expandRow(table, act.rowId, act.expanded);
      break;
    case 'ColumnShown':
      T.showColumn(table, act.columnId, act.visible);
      break;
    case 'ColumnShownToggled': {
      const column = table.getColumn(act.columnId);
      if (column) T.showColumn(table, act.columnId, !column.getIsVisible());
      break;
    }
    case 'ColumnWrapToggled':
      return {
        model: {
          ...model,
          columnLines: {
            ...model.columnLines,
            [act.columnId]: model.columnLines[act.columnId] === 'wrap' ? 1 : 'wrap',
          },
        },
      };
    case 'ColumnPinned':
      T.pinColumn(table, act.columnId, act.side);
      break;
    case 'ColumnMoved':
      T.moveColumn(table, act.columnId, act.direction);
      break;
    case 'RowsAdmitted':
      return { model: { ...model, mountedRows: act.ids } };
    case 'ColumnsMeasured': {
      const measured = T.measureColumns(table, props, model, act);
      if (!measured) return { model };
      if (Object.keys(measured).length) next = { ...next, ...measured };
      break;
    }
    case 'ColumnResized':
      T.resizeColumn(table, act.columnId, act.width);
      break;
    case 'ColumnReset':
      T.resetColumn(table, act.columnId);
      break;
    case 'ColumnLinesChanged':
      return {
        model: { ...model, columnLines: { ...model.columnLines, [act.columnId]: act.lines } },
      };
    case 'LinkEditStarted': {
      if (!props.editable || !table.getCoreRowModel().rowsById[act.rowId]) return { model };
      const key = JSON.stringify([act.rowId, act.columnId]);
      return {
        model: {
          ...model,
          linkEditor: key,
          heldOrder: model.heldOrder ?? table.getRowModel().rows.map((row) => row.id),
        },
        focus: `${model.id}-cell-${encodeURIComponent(key)}`,
      };
    }
    case 'EditStarted':
      return {
        model: model.heldOrder
          ? model
          : { ...model, heldOrder: table.getRowModel().rows.map((row) => row.id) },
      };
    case 'EditEnded':
      return {
        model: Object.values(model.open).some(Boolean) ? model : { ...model, heldOrder: null },
      };
    case 'CellEdited':
      return T.canEditCell(table, props.editable, act.rowId, act.columnId)
        ? { model, emit: DataTableEvents.CellEdited(act) }
        : { model };
    case 'RowActivated':
      return props.rowClickable ? { model, emit: DataTableEvents.RowActivated(act) } : { model };
    case 'RowAction':
      return { model, emit: DataTableEvents.RowAction(act) };
    case 'RowMoved': {
      const target = T.rowMoveFor(table, model.heldOrder, act.rowId, act.direction);
      return target ? move(target) : { model };
    }
    case 'RowDrag':
    case 'ColumnDrag': {
      const which = act._tag === 'RowDrag' ? 'row' : 'column';
      return dragged(model, props, which, act.message);
    }
    case 'ContextRequested':
      if (!props.rowActions?.length || !table.getCoreRowModel().rowsById[act.rowId])
        return { model };
      return {
        model: {
          ...model,
          context: {
            rowId: act.rowId,
            x: act.x,
            y: act.y,
            returnFocusId: act.returnFocusId,
          },
          contextRequest: model.contextRequest + 1,
        },
      };
    case 'ActionsOpened':
      return T.selectedLeafIds(table).length && props.selectionActions?.length
        ? { model: { ...model, actionsOpen: true, actionsKeyed: !!act.keyed } }
        : { model };
    case 'Undo':
      return { model, emit: DataTableEvents.Undo() };
    case 'Redo':
      return { model, emit: DataTableEvents.Redo() };
  }
  if (
    props.manual &&
    (act._tag === 'Sorted' || act._tag === 'PageChanged' || act._tag === 'PageSizeChanged')
  ) {
    const { sorting, pagination } = table.getState();
    return { model, emit: DataTableEvents.RequestedQuery({ sorting, ...pagination }) };
  }
  return { model: next };
}

/** Runs one drag event and applies a finished reorder. */
export function dragged<T>(
  model: DataTableModel,
  props: EffectProps<T>,
  which: 'row' | 'column',
  event: DragEvent,
): Applied {
  const drag = which === 'row' ? model.rowDrag : model.columnDrag;
  const step = stepDrag(drag, event);
  let next: DataTableModel =
    which === 'row' ? { ...model, rowDrag: step.model } : { ...model, columnDrag: step.model };
  const outcome = step.outcome;
  if (
    outcome?._tag !== 'Reordered' ||
    outcome.toContainerId !== drag.id ||
    outcome.fromContainerId !== drag.id
  )
    return { model: next, drag: { which, step } };
  const keyboard = drag.dragState._tag === 'KeyboardDragging';
  const table = engine(props, next.table, (state) => {
    next = { ...next, table: state };
  });
  if (which === 'column') {
    T.dropColumn(table, outcome, keyboard, (columnId) => columnItemId(model.id, columnId));
    return { model: next, drag: { which, step } };
  }
  const drop = T.rowDropFor(table, model.heldOrder, outcome, keyboard, (rowId) =>
    rowItemId(model.id, rowId),
  );
  if (!drop || !T.canMoveRows(table, props.reorderRows, drop))
    return { model: next, drag: { which, step } };
  if (table.getState().sorting.length)
    return {
      model: { ...next, pendingMove: { ...drop, rowIds: [...drop.rowIds] }, confirmOpen: true },
      drag: { which, step },
    };
  return {
    model: next,
    emit: DataTableEvents.RowsReordered({ ...drop, rowIds: [...drop.rowIds] }),
    drag: { which, step },
  };
}

/** Applies a table transition that needs no other bookkeeping. */
export function withTable<T>(
  model: DataTableModel,
  props: EffectProps<T>,
  change: (table: ReturnType<typeof engine<T>>) => void,
): DataTableModel {
  let next = model;
  const table = engine(props, model.table, (state) => {
    next = { ...next, table: state };
  });
  change(table);
  return next;
}

export const filterValueOf = (value: unknown) => value as FilterValue;
export { Lines };
