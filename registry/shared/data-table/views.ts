import { Schema } from 'effect';
import type { TableState } from '@tanstack/table-core';
import type { ColumnLines } from './types';

/** What a saved view reads and writes: either port's DataTable Model. */
interface ViewModel {
  readonly table: TableState;
  readonly columnLines: Readonly<Record<string, ColumnLines>>;
  readonly heldOrder: readonly string[] | null;
}
/** A saved view contains presentation/query state, independently of data,
 * selection, pagination and the lifetimes of open controls. */
export const ViewState = Schema.Struct({
  sorting: Schema.Array(Schema.Struct({ id: Schema.String, desc: Schema.Boolean })),
  columnFilters: Schema.Array(Schema.Struct({ id: Schema.String, value: Schema.Unknown })),
  columnVisibility: Schema.Record(Schema.String, Schema.Boolean),
  columnOrder: Schema.Array(Schema.String),
  globalFilter: Schema.Unknown,
  columnLines: Schema.Record(Schema.String, Schema.Literals([1, 2, 'wrap'])),
});
export type ViewState = typeof ViewState.Type;
export const captureView = (model: ViewModel): ViewState => ({
  sorting: model.table.sorting,
  columnFilters: model.table.columnFilters,
  columnVisibility: model.table.columnVisibility,
  columnOrder: model.table.columnOrder,
  globalFilter: model.table.globalFilter ?? '',
  columnLines: model.columnLines,
});
export function restoreView<M extends ViewModel>(model: M, view: ViewState): M {
  return {
    ...model,
    heldOrder: null,
    columnLines: view.columnLines,
    table: {
      ...model.table,
      sorting: view.sorting.map((sort) => ({ ...sort })),
      columnFilters: view.columnFilters.map((filter) => ({ ...filter })),
      columnVisibility: { ...view.columnVisibility },
      columnOrder: [...view.columnOrder],
      globalFilter: view.globalFilter,
      pagination: { ...model.table.pagination, pageIndex: 0 },
    },
  };
}
