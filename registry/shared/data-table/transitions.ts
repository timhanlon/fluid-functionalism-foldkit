// The DataTable's TanStack state transitions, shared by the Foldkit and the
// Effect UI ports. Each takes the engine built over the current state (its
// setters write the next state through the engine's callback) and plain
// arguments; none depends on either framework.
import type { Table } from '@tanstack/table-core';
import {
  displayedRows,
  drawnColumns,
  drawnOrder,
  metaOf,
  setOrderKeepingFrozen,
  utilityColumns,
} from './engine';
import { placementAtBoundary } from './reorder';
import { sizingConfig } from './sizing';
import type { ColumnLines, FilterValue, Props, RowMove } from './types';

const resetPage = <T>(table: Table<T>) => table.setPageIndex(0);

/** Leaf rows the selection holds (group rows only aggregate theirs). */
export const selectedLeafIds = <T>(table: Table<T>): string[] =>
  table
    .getSelectedRowModel()
    .flatRows.filter((row) => !row.subRows.length)
    .map((row) => row.id);

export function sort<T>(
  table: Table<T>,
  columnId: string,
  multi: boolean,
  direction?: 'asc' | 'desc' | 'none',
): void {
  if (direction === 'none') table.getColumn(columnId)?.clearSorting();
  else
    table
      .getColumn(columnId)
      ?.toggleSorting(direction === undefined ? undefined : direction === 'desc', multi);
  resetPage(table);
}

export function search<T>(table: Table<T>, query: string, columnId?: string): void {
  table.setGlobalFilter(columnId ? { column: columnId, query } : query);
  resetPage(table);
}

export function setFilter<T>(table: Table<T>, columnId: string, value: unknown): void {
  table.getColumn(columnId)?.setFilterValue(value);
  resetPage(table);
}

export const removeFilter = <T>(table: Table<T>, columnId: string) =>
  setFilter(table, columnId, undefined);

export function clearFilters<T>(table: Table<T>): void {
  table.resetColumnFilters(true);
  resetPage(table);
}

/** Toggles one row, or with `range` every row from the anchor to it; returns
 * the next anchor. */
export function selectRow<T>(
  table: Table<T>,
  anchor: string | null,
  rowId: string,
  selected: boolean,
  range?: boolean,
): string {
  const rows = table.getRowModel().rows;
  const from = anchor ? rows.findIndex((row) => row.id === anchor) : -1;
  const to = rows.findIndex((row) => row.id === rowId);
  if (range && from >= 0 && to >= 0) {
    for (const row of rows.slice(Math.min(from, to), Math.max(from, to) + 1))
      row.toggleSelected(selected);
  } else table.getCoreRowModel().rowsById[rowId]?.toggleSelected(selected);
  return range && anchor ? anchor : rowId;
}

export const selectAll = <T>(table: Table<T>, selected: boolean) =>
  table.toggleAllRowsSelected(selected);
export const clearSelection = <T>(table: Table<T>) => table.resetRowSelection(true);
export const expandRow = <T>(table: Table<T>, rowId: string, expanded?: boolean) =>
  table.getCoreRowModel().rowsById[rowId]?.toggleExpanded(expanded);

export const setPage = <T>(table: Table<T>, page: number) =>
  table.setPageIndex(Math.max(0, Math.min(page, Math.max(0, table.getPageCount() - 1))));

export function setPageSize<T>(table: Table<T>, size: number): void {
  if (Number.isInteger(size) && size > 0) {
    table.setPageSize(size);
    if (table.options.manualPagination) resetPage(table);
  }
}

/** Keeps the page in range after the data shrinks. */
export function syncPage<T>(table: Table<T>, pageIndex: number): void {
  const last = Math.max(0, table.getPageCount() - 1);
  if (pageIndex > last) table.setPageIndex(last);
}

export function showColumn<T>(table: Table<T>, columnId: string, visible: boolean): void {
  if (!utilityColumns.has(columnId)) table.getColumn(columnId)?.toggleVisibility(visible);
}

/** Pinning left pins every visible column up to this one, as upstream does. */
export function pinColumn<T>(
  table: Table<T>,
  columnId: string,
  side: 'left' | 'right' | 'none',
): void {
  if (utilityColumns.has(columnId)) return;
  if (side === 'none')
    table.setColumnPinning((old) => ({
      ...old,
      left: (old.left ?? []).filter((id) => utilityColumns.has(id)),
      right: (old.right ?? []).filter((id) => utilityColumns.has(id)),
    }));
  else if (side === 'left') {
    const right = new Set(table.getState().columnPinning.right ?? []);
    const ids = table
      .getVisibleLeafColumns()
      .map((c) => c.id)
      .filter((id) => !right.has(id));
    const at = ids.indexOf(columnId);
    if (at >= 0) table.setColumnPinning((old) => ({ ...old, left: ids.slice(0, at + 1) }));
  } else table.getColumn(columnId)?.pin('right');
}

const movableIds = <T>(table: Table<T>) =>
  drawnColumns(table)
    .filter((column) => !utilityColumns.has(column.id))
    .map((column) => column.id);

/** Swaps a column with its drawn neighbour, keeping frozen columns in place. */
export function moveColumn<T>(table: Table<T>, columnId: string, direction: -1 | 1): void {
  if (utilityColumns.has(columnId)) return;
  const order = drawnOrder(table),
    movable = new Set(movableIds(table));
  const ids = order.filter((id) => movable.has(id));
  const from = ids.indexOf(columnId),
    to = from + direction;
  if (from < 0 || to < 0 || to >= ids.length) return;
  [ids[from], ids[to]] = [ids[to]!, ids[from]!];
  let slot = 0;
  setOrderKeepingFrozen(
    table,
    order.map((id) => (movable.has(id) ? ids[slot++]! : id)),
  );
}

/** The narrowest a column drags or steps to: room for a short header. */
export const MIN_COLUMN_WIDTH = 64;
/** Keyboard resizing moves a column this many px per arrow press. */
export const RESIZE_STEP = 16;

/** A width the reader dragged or stepped to. It stops at MIN_COLUMN_WIDTH,
 * or at the column's own width when that is already narrower, so
 * max(min(from, 64), width). Only the resized column: measured and saved
 * widths pass as they are. */
export function resizeColumn<T>(table: Table<T>, columnId: string, width: number): void {
  const column = table.getColumn(columnId);
  if (!column || !Number.isFinite(width)) return;
  const from = column.getSize();
  const floored =
    width >= MIN_COLUMN_WIDTH || width >= from ? width : Math.min(from, MIN_COLUMN_WIDTH);
  table.setColumnSizing((old) => ({
    ...old,
    [columnId]: Math.max(
      column.columnDef.minSize ?? 0,
      Math.min(column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER, floored),
    ),
  }));
}

export function resetColumn<T>(table: Table<T>, columnId: string): void {
  table.setColumnSizing((old) => {
    const next = { ...old };
    delete next[columnId];
    return next;
  });
}

/** What a measured set of column widths changes: the fitted widths of a
 * fixed-width table, or the resizable table's sizing (which this writes),
 * and whether that sizing came from the loading skeleton. `undefined` when
 * the measurement is stale or invalid and nothing changes. */
export function measureColumns<T>(
  table: Table<T>,
  props: Props<T, unknown>,
  current: {
    readonly generation: number;
    readonly sizingFromSkeleton: boolean;
    readonly columnLines: Readonly<Record<string, ColumnLines>>;
    readonly fittedWidths: Readonly<Record<string, number>>;
  },
  measured: {
    readonly key: string;
    readonly size?: 'default' | 'compact';
    readonly widths: Record<string, number>;
  },
):
  | { readonly fittedWidths?: Record<string, number>; readonly sizingFromSkeleton?: boolean }
  | undefined {
  if (props.size && measured.size && props.size !== measured.size) return undefined;
  const config = sizingConfig(
    table,
    { ...props, size: measured.size ?? props.size },
    current.generation,
    current.sizingFromSkeleton,
    current.columnLines,
  );
  if (
    measured.key !== config.key ||
    Object.values(measured.widths).some((width) => !Number.isFinite(width) || width <= 0)
  )
    return undefined;
  if (props.resizeColumns) {
    if (config.seeded && !(config.guessed && !config.loading)) return undefined;
    table.setColumnSizing((old) =>
      config.guessed ? measured.widths : { ...measured.widths, ...old },
    );
    return { sizingFromSkeleton: config.loading };
  }
  return JSON.stringify(current.fittedWidths) !== JSON.stringify(measured.widths)
    ? { fittedWidths: measured.widths }
    : {};
}

/** The rows to show while an edit holds the order still. */
export const topLevelRows = <T>(table: Table<T>, heldOrder: readonly string[] | null) =>
  displayedRows(table, heldOrder).filter((row) => row.depth === 0);

/** The move Alt+arrow asks for: the selection (or this row) past its
 * neighbour. */
export function rowMoveFor<T>(
  table: Table<T>,
  heldOrder: readonly string[] | null,
  rowId: string,
  direction: -1 | 1,
): RowMove | undefined {
  const rows = topLevelRows(table, heldOrder);
  const row = rows.find((row) => row.id === rowId);
  if (!row) return undefined;
  const selected = rows.filter((row) => row.getIsSelected());
  const moving = selected.length ? selected : [row];
  const from = rows.indexOf(direction === -1 ? moving[0]! : moving[moving.length - 1]!);
  const target = rows[from + direction];
  return target
    ? {
        rowIds: moving.map((row) => row.id),
        targetId: target.id,
        place: direction === 1 ? 'after' : 'before',
      }
    : undefined;
}

/** Whether a reorder can apply: rows are reorderable, the target exists and
 * is not one of the moved rows. */
export const canMoveRows = <T>(table: Table<T>, reorderRows: boolean | undefined, move: RowMove) =>
  !!reorderRows &&
  !!table.getCoreRowModel().rowsById[move.targetId] &&
  !move.rowIds.includes(move.targetId);

/** The move a finished row drag asks for. `rowIdOf` maps a draggable's item
 * id back to its row; a keyboard drag forward lands after the target. */
export function rowDropFor<T>(
  table: Table<T>,
  heldOrder: readonly string[] | null,
  drop: { readonly itemId: string; readonly fromIndex: number; readonly toIndex: number },
  keyboard: boolean,
  itemIdOf: (rowId: string) => string,
): RowMove | undefined {
  const rows = topLevelRows(table, heldOrder);
  const row = rows.find((row) => itemIdOf(row.id) === drop.itemId);
  const ids = row?.getIsSelected()
    ? rows.filter((r) => r.getIsSelected()).map((r) => r.id)
    : row
      ? [row.id]
      : [];
  const boundary = drop.toIndex + (keyboard && drop.toIndex > drop.fromIndex ? 1 : 0);
  const placement = placementAtBoundary(
    rows.map((row) => row.id),
    ids,
    boundary,
  );
  return placement ? { rowIds: ids, ...placement } : undefined;
}

/** Applies a finished column drag to the column order. */
export function dropColumn<T>(
  table: Table<T>,
  drop: { readonly itemId: string; readonly fromIndex: number; readonly toIndex: number },
  keyboard: boolean,
  itemIdOf: (columnId: string) => string,
): void {
  const ids = movableIds(table);
  const id = ids.find((id) => itemIdOf(id) === drop.itemId);
  const boundary = drop.toIndex + (keyboard && drop.toIndex > drop.fromIndex ? 1 : 0);
  const placement = id ? placementAtBoundary(ids, [id], boundary) : undefined;
  if (!id || !placement) return;
  const reordered = moveRows(ids, { rowIds: [id], ...placement }, (id) => id);
  const visible = new Set(ids);
  let index = 0;
  setOrderKeepingFrozen(
    table,
    drawnOrder(table).map((id) => (visible.has(id) ? reordered[index++]! : id)),
  );
}

export function moveRows<T>(data: readonly T[], move: RowMove, getId: (row: T) => string): T[] {
  const ids = new Set(move.rowIds);
  if (ids.has(move.targetId)) return [...data];
  const rest = data.filter((row) => !ids.has(getId(row))),
    at = rest.findIndex((row) => getId(row) === move.targetId);
  if (at < 0) return [...data];
  const index = at + (move.place === 'after' ? 1 : 0);
  return [
    ...rest.slice(0, index),
    ...data.filter((row) => ids.has(getId(row))),
    ...rest.slice(index),
  ];
}

/** A plain calendar day, as both ports' date pickers report it. */
export interface PlainDay {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}
export const isoDay = (day: PlainDay) =>
  `${day.year}-${String(day.month).padStart(2, '0')}-${String(day.day).padStart(2, '0')}`;
/** The local-noon date of an ISO day, or undefined. */
export const dateOfIso = (iso: string | undefined) => {
  if (!iso) return undefined;
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

/** The date filter a column holds, when it holds one. */
export function dateFilterOf<T>(table: Table<T>, columnId: string) {
  const filter = table.getColumn(columnId)?.getFilterValue() as FilterValue | undefined;
  return filter && typeof filter === 'object' && filter.kind === 'date' ? filter : undefined;
}
/** A date filter is a range unless its op is before or after. */
export const isRangeFilter = (filter: { readonly op?: string }) =>
  !filter.op || filter.op === 'between';
/** Writes a picked range or day into a date filter. */
export function pickDateFilter<T>(
  table: Table<T>,
  columnId: string,
  picked:
    | { readonly kind: 'range'; readonly from?: PlainDay; readonly to?: PlainDay }
    | { readonly kind: 'single'; readonly day?: PlainDay },
): void {
  const filter = dateFilterOf(table, columnId);
  if (!filter) return;
  table.getColumn(columnId)?.setFilterValue({
    ...filter,
    from:
      picked.kind === 'range'
        ? picked.from && isoDay(picked.from)
        : filter.op === 'after' && picked.day
          ? isoDay(picked.day)
          : undefined,
    to:
      picked.kind === 'range'
        ? picked.to && isoDay(picked.to)
        : filter.op === 'before' && picked.day
          ? isoDay(picked.day)
          : undefined,
  });
  table.setPageIndex(0);
}

/** An editable cell's row, column and current value, or undefined. */
export function editTarget<T>(table: Table<T>, rowId: string, columnId: string) {
  const row = table.getCoreRowModel().rowsById[rowId],
    column = table.getColumn(columnId);
  return row && column ? { row, column, raw: row.getValue(columnId) } : undefined;
}

/** The number editor's choices: its options plus the current value. */
export function numberChoices<T>(table: Table<T>, rowId: string, columnId: string) {
  const target = editTarget(table, rowId, columnId);
  if (!target) return undefined;
  const editor = metaOf(target.column).editor;
  const options =
    typeof editor === 'object' && editor.type === 'number' ? (editor.options ?? []) : [];
  const value = target.raw == null ? undefined : String(target.raw);
  return {
    value,
    items: [...new Set([...options.map(String), ...(value === undefined ? [] : [value])])].map(
      (value) => ({ value, label: value }),
    ),
  };
}
/** A typed or picked number: null when cleared, undefined when not a number. */
export function parsedNumber(text: string): number | null | undefined {
  if (text.trim() === '') return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : undefined;
}

/** The tags editor's current values, choices and whether it creates tags. */
export function tagChoices<T>(table: Table<T>, rowId: string, columnId: string) {
  const target = editTarget(table, rowId, columnId);
  if (!target) return undefined;
  const editor = metaOf(target.column).editor;
  const settings = typeof editor === 'object' && editor.type === 'tags' ? editor : undefined;
  const values = Array.isArray(target.raw) ? target.raw.map(String) : [];
  return {
    values,
    creatable: settings?.creatable,
    items: [...new Set([...(settings?.options ?? []), ...values])].map((value) => ({
      value,
      label: value,
    })),
  };
}

/** Whether a cell edit is allowed through to the parent. */
export function canEditCell<T>(
  table: Table<T>,
  editable: boolean | undefined,
  rowId: string,
  columnId: string,
): boolean {
  const column = table.getColumn(columnId);
  return (
    !!editable && !!column && !!metaOf(column).editor && !!table.getCoreRowModel().rowsById[rowId]
  );
}
