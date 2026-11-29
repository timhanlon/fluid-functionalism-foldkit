import { ghost as ghostClasses } from '../../shared/data-table/classes';
// The Effect UI DataTable's drag ghosts, as the Foldkit drag.ts draws them:
// a copy of the dragged header or rows that follows the pointer, with the
// drop line, while a pointer drag is under way.
import { Component, Mount } from '@effect/ui';
import { Html } from '@effect/ui/html';
import type { Row, Table } from '@tanstack/table-core';
import { Effect, Schema } from 'effect';
import { displayedRows } from '../../shared/data-table/engine';
import { Point, pointProperty } from '../../shared/data-table/ghost-surface';
import { mountColumnGhost } from '../../shared/data-table/column-ghost-runtime';
import { mountRowGhost } from '../../shared/data-table/row-ghost-runtime';
import { DataTableMessage as M, rowItemId, type DataTableModel } from './effect-model';

type Msg = typeof M.Type;

const ColumnGhostSurface = Html.customElement({
  tag: 'ff-data-table-column-ghost',
  properties: { [pointProperty]: Point },
});
const RowGhostSurface = Html.customElement({
  tag: 'ff-data-table-row-ghost',
  properties: { [pointProperty]: Point },
});

const scoped = (setup: () => () => void) =>
  Effect.acquireRelease(Effect.sync(setup), (dispose) => Effect.sync(dispose)).pipe(
    Effect.andThen(Effect.never),
    Effect.as(Component.noop),
  );
export const RunColumnGhost = Mount.make(
  'RunColumnGhost',
  { args: { itemId: Schema.String } },
  (host: HTMLElement, { itemId }) => scoped(() => mountColumnGhost(host, itemId, 'top-layer')),
);
export const RunRowGhost = Mount.make(
  'RunRowGhost',
  { args: { itemId: Schema.String, rowIds: Schema.Array(Schema.String) } },
  (host: HTMLElement, { itemId, rowIds }) =>
    scoped(() => mountRowGhost(host, itemId, rowIds, 'top-layer')),
);

/** The source row and its selected peers on this page travel together. */
export function carriedRows<T>(model: DataTableModel, rows: readonly Row<T>[]): readonly Row<T>[] {
  const drag = model.rowDrag.dragState;
  if (drag._tag !== 'Dragging') return [];
  const source = rows.find((row) => rowItemId(model.id, row.id) === drag.itemId);
  if (!source || source.depth !== 0) return [];
  return source.getIsSelected()
    ? rows.filter((row) => row.depth === 0 && row.getIsSelected())
    : [source];
}

export function Ghosts<T>(h: Html.H<Msg>, model: DataTableModel, table: Table<T>) {
  const column = model.columnDrag.dragState;
  const row = model.rowDrag.dragState;
  return [
    column._tag === 'Dragging'
      ? ColumnGhostSurface(h)
          .key('column-ghost')
          .attrs({ 'aria-hidden': 'true', inert: '', popover: 'manual' })
          .attr('data-slot', 'data-table-ghost')
          .class(ghostClasses)
          .ffDataTableDragPoint({
            x: column.current.clientX,
            y: column.current.clientY,
            ...(column.dropTarget?.containerId === model.columnDrag.id
              ? { dropIndex: column.dropTarget.index }
              : {}),
          })
          .onMount(RunColumnGhost({ itemId: column.itemId }))
      : null,
    row._tag === 'Dragging'
      ? RowGhostSurface(h)
          .key('row-ghost')
          .attrs({ 'aria-hidden': 'true', inert: '', popover: 'manual' })
          .attr('data-slot', 'data-table-ghost')
          .class(ghostClasses)
          .ffDataTableDragPoint({
            x: row.current.clientX,
            y: row.current.clientY,
            ...(row.dropTarget?.containerId === model.rowDrag.id
              ? { dropIndex: row.dropTarget.index }
              : {}),
          })
          .onMount(
            RunRowGhost({
              itemId: row.itemId,
              rowIds: carriedRows(model, displayedRows(table, model.heldOrder)).map((r) => r.id),
            }),
          )
      : null,
  ];
}
