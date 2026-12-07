import { returnsToActionsButton, settleActionsFocus } from '../../shared/data-table/actions-focus';
import { admittedRows, admissionIds } from '../../shared/data-table/row-admission';
import { PIN_CSS } from '../../shared/data-table/pin-css';
import * as dt from '../../shared/data-table/classes';
import * as tableStyle from '../../shared/table/classes';
import * as commandStyle from '../../shared/command-menu/classes';
import * as dStyle from '../../shared/dropdown/classes';
// Ported from mickadesign/fluid-functionalism at f801409, registry/default/
// data-table.tsx, as the Foldkit index.ts draws it. Table state is TanStack's
// through the neutral transitions; the native runtime (behaviour.ts) reports
// pointer, keyboard and geometry events.
import { scrollClasses } from '../../shared/data-table/classes';
import { viewport as scrollViewport } from '../../shared/scroll-area/classes';
import { Command, Component, Mount, View } from '@effect/ui';
import { Html } from '@effect/ui/html';
import type { Column, Row, Table as Engine } from '@tanstack/table-core';
import { Effect, Option, Queue, Schema, Stream, type Scope } from 'effect';
import type { ButtonElement } from '@effect/ui-kit';
import { Button } from '../button';
import { Checkbox } from '../checkbox';
import { Tooltip } from '../tooltip';
import {
  rowMoveKeys,
  rowMoveTip,
  rowSelectKeys,
  rowSelectTip,
  selectAllTip,
} from '../../shared/data-table/tooltips';
import { isCellText } from '../../shared/data-table/cell-text';
import {
  dragCommands,
  dragSubscriptions,
  draggableAttributes,
  draggableKey,
  draggablePress,
  draggableStyle,
  droppableAttributes,
  isDragging,
  draggedItemId,
  sortableAttributes,
} from '../drag-and-drop';
import { Icon } from '../icons';
import { ScrollAreaDecoration } from '../scroll-area';
import { Subscription } from '@effect/ui';
import {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
} from '../table';
import { mountTable, type TableEvent } from '../../shared/data-table/behaviour';
import { expansionProperty } from '../../shared/data-table/expansion-runtime';
import {
  frozenMirrorIds,
  highlightFrame,
  mountFrozen,
} from '../../shared/data-table/frozen-runtime';
import { domMount } from '../dom-mount';
import {
  displayedRows,
  drawnColumns,
  engine,
  metaOf,
  utilityColumns,
} from '../../shared/data-table/engine';
import { emptyFilter, filterOf } from '../../shared/data-table/filters';
import { restColumn, sizingConfig } from '../../shared/data-table/sizing';
import { markerColumns } from '../../shared/data-table/markers';
import * as T from '../../shared/data-table/transitions';
import {
  action,
  apply,
  columnItemId,
  DataTableEvents,
  DataTableMessage as M,
  dragged,
  drawnState,
  initModel,
  rowItemId,
  withTable,
  DataTableModel,
  type Applied,
  type EffectProps,
  type TableAction,
} from './effect-model';
import {
  ActionMenu,
  FiltersPart,
  iconTrigger,
  PaginationPart,
  SearchPart,
  SelectionBarPart,
  TitlePart,
  ViewOptionsPart,
} from './effect-parts';
import { FilterChips } from './effect-filters';
import { CellEditor, valueText } from './effect-editors';
import { TreeCell } from './effect-tree';
import { HoverMarkers } from './effect-markers';
import { CommandMenu } from '../command-menu';
import { Dialog } from '../dialog';
import { Dropdown } from '../dropdown';
import { carriedRows, Ghosts } from './effect-drag';

export * from '../../shared/data-table/types';
export {
  DataTableEvents,
  DataTableMessage,
  DataTableModel,
  type EffectProps,
} from './effect-model';
export { moveRows } from '../../shared/data-table/transitions';
export { ViewState, captureView, restoreView } from '../../shared/data-table/views';
import { captureView } from '../../shared/data-table/views';
export * as History from '../../shared/data-table/history';
export { selectColumn, rowHandleColumn, rowActionsColumn } from '../../shared/data-table/columns';

type Msg = typeof M.Type;
type H = Html.H<Msg>;

const Opaque = <A>() => Schema.declare((_: unknown): _ is A => true);

/** The root carries the expanded state as a property, so the expansion
 * runtime captures row positions before the view patches the rows. */
const DataTableSurface = Html.customElement({
  tag: 'ff-data-table-surface',
  properties: { [expansionProperty]: Schema.String },
});

const stream =
  <E>(setup: (element: HTMLElement, emit: (event: E) => void) => () => void) =>
  (element: HTMLElement) =>
    Stream.callback<E>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => setup(element, (event) => Queue.offerUnsafe(queue, event))),
        (dispose) => Effect.sync(dispose),
      ),
    );
/** Native pointer, keyboard and geometry work: resize, measuring, row
 * keyboard, selection, context requests, expansion motion and sort arrows. */
export const RunDataTable = Mount.makeStream(
  'RunDataTable',
  { args: {} },
  stream<TableEvent>(mountTable),
);
/** The frozen columns' overlays and fade planes. */
export const RunFrozen = domMount('RunFrozen', mountFrozen);

/** Focuses an element by id once the view has drawn it. */
export const FocusElement = Command.make(
  'FocusElement',
  { args: { id: Schema.String } },
  ({ id }) =>
    Effect.sync(() => {
      if (typeof document === 'undefined') return Component.noop;
      const focus = () => document.getElementById(id)?.focus();
      if (document.getElementById(id)) focus();
      else requestAnimationFrame(focus);
      return Component.noop;
    }),
);

/** Once the actions menu closes, sends focus that returns to the Actions
 * button on to the table's row (see actions-focus.ts). */
export const SettleActionsFocus = Command.make(
  'SettleActionsFocus',
  { args: { id: Schema.String } },
  ({ id }) =>
    Effect.sync(() => {
      if (typeof document !== 'undefined') settleActionsFocus(id);
      return Component.noop;
    }),
);

export const DataTableProps = Schema.Struct({
  id: Schema.String,
  config: Opaque<EffectProps<unknown>>(),
  /** Which slots the parent passed: a slot's outlet can't say. */
  slotted: Schema.Struct({
    toolbar: Schema.Boolean,
    emptyAction: Schema.Boolean,
    tools: Schema.optional(Schema.Boolean),
  }),
  /** A parent's change to the table's own state (restore a saved view, a
   * page size, a playground setting, a scripted resize): applied once each
   * time `revision` changes. The table owns its state; this is the way in. */
  request: Schema.optional(Opaque<DataTableRequest>()),
  /** Draws a header in place of the toolbar, given the table's own search
   * (the keyboard section: a title, the search, a description). */
  header: Schema.optional(Opaque<DataTableHeader>()),
});
export type DataTableHeader = (
  h: H,
  search: View.Content<Msg, Scope.Scope>,
  /** The view options menu (the home tile's toolbar draws it beside the search). */
  viewOptions: View.Content<Msg, Scope.Scope>,
) => View.Content<Msg, Scope.Scope>;
export interface DataTableRequest {
  readonly revision: number;
  /** A change to the table's state, or one of the table's own actions (a
   * scripted column resize, say), applied as if the table had seen it. */
  readonly apply: ((model: DataTableModel) => DataTableModel) | TableAction;
}

function cellAttributes<R>(
  model: DataTableModel,
  column: Column<R>,
  size: 'default' | 'compact' | undefined,
  rest: string | undefined,
) {
  const pinned = column.getIsPinned(),
    lines = model.columnLines[column.id] ?? metaOf(column).lines ?? 1;
  const width = `${column.id === 'actions' && size === 'compact' ? column.getSize() - 4 : column.getSize()}px`;
  return {
    attrs: {
      'data-dragged': String(
        isDragging(model.columnDrag) &&
          draggedItemId(model.columnDrag) === columnItemId(model.id, column.id),
      ),
      'data-column': column.id,
      'data-lines': String(lines),
      'data-pinned': pinned || undefined,
      'data-pin-edge':
        pinned &&
        (pinned === 'left' ? column.getIsLastColumn('left') : column.getIsFirstColumn('right'))
          ? pinned
          : undefined,
    },
    style: {
      ...(column.id !== rest ? { width } : {}),
      'min-width': width,
      ...(pinned === 'left'
        ? { left: `${column.getStart('left')}px` }
        : pinned === 'right'
          ? { right: `${column.getAfter('right')}px` }
          : {}),
    },
  };
}

const sortDirection = (sort: false | 'asc' | 'desc'): 'ascending' | 'descending' | 'none' =>
  sort === 'asc' ? 'ascending' : sort === 'desc' ? 'descending' : 'none';

function HeaderRow<R>(h: H, model: DataTableModel, props: EffectProps<R>, table: Engine<R>) {
  const dataColumns = drawnColumns(table).filter((column) => !utilityColumns.has(column.id));
  const rest = restColumn(table, !!props.resizeColumns);
  return TableHeader(h).children(
    TableRow(h, { keepRule: props.fill }).children(
      ...drawnColumns(table).map((column, index) => {
        const label = metaOf(column).label ?? String(column.columnDef.header ?? column.id),
          sort = column.getIsSorted();
        const cell = cellAttributes(model, column, props.size, rest);
        const base = { ...cell.attrs, scope: 'col', 'aria-sort': sortDirection(sort) };
        if (column.id === 'select')
          return TableHead(h)
            .key(column.id)
            .class(
              tableStyle.head(dt.cell),
              cell.attrs['data-pin-edge'] ? dt.pinEdgeClass(cell.attrs['data-pin-edge']) : '',
            )
            .attrs({
              ...base,
              'data-check-revealed': String(
                table.getIsAllRowsSelected() || table.getIsSomeRowsSelected(),
              ),
            })
            .style(cell.style)
            .children(
              Tooltip(h, {
                key: 'tip-select-all',
                props: {
                  content: selectAllTip(table),
                  side: 'top',
                  hoverable: false,
                  radius: props.radius,
                },
                trigger: (element) =>
                  Checkbox(h, {
                    element,
                    id: `${model.id}-select-all`,
                    label: 'Select all rows',
                    checked: table.getIsAllRowsSelected(),
                    indeterminate: table.getIsSomeRowsSelected(),
                    onToggle: (selected) => M.ToggledAllRows({ selected }),
                    size: props.size,
                    radius: props.radius,
                  }),
              }),
            );
        if (utilityColumns.has(column.id))
          return TableHead(h)
            .key(column.id)
            .class(
              tableStyle.head(metaOf(column).className),
              dt.cell,
              cell.attrs['data-pin-edge'] ? dt.pinEdgeClass(cell.attrs['data-pin-edge']) : '',
            )
            .attrs(base)
            .style(cell.style);
        const itemId = columnItemId(model.id, column.id);
        const dragIndex = dataColumns.findIndex((c) => c.id === column.id);
        const kind = filterOf(table, column);
        const canMenu =
          column.getCanSort() ||
          (props.filters && kind) ||
          props.reorderColumns ||
          column.getCanPin();
        const items = [
          ...(column.getCanSort()
            ? [
                {
                  label: 'Sort ascending',
                  value: action({
                    _tag: 'Sorted',
                    columnId: column.id,
                    multi: false,
                    direction: 'asc',
                  }),
                },
                {
                  label: 'Sort descending',
                  value: action({
                    _tag: 'Sorted',
                    columnId: column.id,
                    multi: false,
                    direction: 'desc',
                  }),
                },
                ...(sort
                  ? [
                      {
                        label: 'Clear sort',
                        value: action({
                          _tag: 'Sorted',
                          columnId: column.id,
                          multi: false,
                          direction: 'none',
                        }),
                      },
                    ]
                  : []),
              ]
            : []),
          ...(props.filters && kind
            ? [
                {
                  label: 'Filter',
                  value: action({
                    _tag: 'FilterChanged',
                    columnId: column.id,
                    value: column.getFilterValue() ?? emptyFilter(kind),
                  }),
                },
              ]
            : []),
          ...(props.reorderColumns
            ? [
                {
                  label: 'Move left',
                  value: action({ _tag: 'ColumnMoved', columnId: column.id, direction: -1 }),
                  disabled: dataColumns[0]?.id === column.id,
                },
                {
                  label: 'Move right',
                  value: action({ _tag: 'ColumnMoved', columnId: column.id, direction: 1 }),
                  disabled: dataColumns.at(-1)?.id === column.id,
                },
              ]
            : []),
          ...(column.getCanPin()
            ? [
                {
                  label: column.getIsPinned() ? 'Unfreeze columns' : 'Freeze up to here',
                  value: action({
                    _tag: 'ColumnPinned',
                    columnId: column.id,
                    side: column.getIsPinned() ? 'none' : 'left',
                  }),
                },
              ]
            : []),
        ];
        const heading = h.div
          .attr('data-slot', 'data-table-heading')
          .class(dt.heading)
          .children(
            canMenu
              ? ActionMenu(h, model, props, `header-${column.id}`, {
                  label,
                  items,
                  chevron: false,
                  trigger: (element) =>
                    element
                      .attr('data-slot', 'data-table-header-trigger')
                      .class(dt.headerTrigger)
                      .attr('data-sorted', String(!!sort))
                      .children(
                        h.span
                          .attr('data-dropdown-trigger-content', '')
                          .class(dStyle.triggerContent)
                          .children(
                            h.span
                              .attr('data-slot', 'data-table-header-label')
                              .class(dt.headerLabel)
                              .children(
                                metaOf(column).icon
                                  ? Icon<Msg>(metaOf(column).icon!, props.icons)
                                  : null,
                                label,
                              ),
                            column.getCanSort()
                              ? h.span
                                  .attr('data-slot', 'data-table-sort-glyph')
                                  .class(dt.sortGlyph)
                                  .attr('aria-hidden', 'true')
                                  .children(
                                    h.span
                                      .attr('data-slot', 'data-table-sort-arrow')
                                      .class(dt.sortArrow)
                                      .attr('data-sort', sort || 'none')
                                      .style({
                                        transform: `rotate(${sort === 'desc' ? 180 : 0}deg)`,
                                      })
                                      .children(Icon<Msg>('arrow-up', props.icons)),
                                  )
                              : null,
                          ),
                      ),
                })
              : h.span
                  .attr('data-slot', 'data-table-header-label')
                  .class(dt.headerLabel)
                  .children(label),
            props.reorderColumns
              ? Button(h, {
                  element: DragHandle(h, model, 'column', itemId, model.columnDrag.id, dragIndex),
                  label: `Move column ${label}`,
                  children: Icon<Msg>('grip-vertical', props.icons),
                  variant: 'ghost',
                  size: 'icon-compact',
                  radius: props.radius,
                  className: dt.columnHandle,
                })
              : null,
          );
        const resize =
          props.resizeColumns && column.getCanResize()
            ? h.span
                .attr('data-slot', 'data-table-resize')
                .class(dt.resize)
                .attrs({
                  role: 'separator',
                  tabindex: '0',
                  'aria-label': `Resize ${label}`,
                  'aria-orientation': 'vertical',
                  'aria-valuenow': String(column.getSize()),
                  'aria-valuemin': String(T.MIN_COLUMN_WIDTH),
                  'data-resize-column': column.id,
                })
                // ← / → step the width in the shared runtime (behaviour.ts).
                .on(
                  'dblclick',
                  M.ReportedTable({ action: { _tag: 'ColumnReset', columnId: column.id } }),
                )
                .children(h.span.class(dt.resizeLine))
            : null;
        return TableHead(h, { hoverIndex: !props.fill && canMenu ? index : undefined })
          .key(column.id)
          .class(
            tableStyle.head(metaOf(column).className),
            dt.cell,
            cell.attrs['data-pin-edge'] ? dt.pinEdgeClass(cell.attrs['data-pin-edge']) : '',
          )
          .attrs({
            ...base,
            'data-head-action': canMenu ? '' : undefined,
            'data-held': model.open[`menu-header-${column.id}`] ? '' : undefined,
            ...(props.reorderColumns &&
            model.rowDrag.dragState._tag === 'Idle' &&
            !utilityColumns.has(column.id)
              ? sortableAttributes(itemId)
              : {}),
          })
          .style(cell.style)
          .children(heading, resize);
      }),
    ),
  );
}

/** A row or column grip: the drag machine's draggable, without the option
 * role and sortable id (its row or header carries the sortable id). */
function DragHandle(
  h: H,
  model: DataTableModel,
  which: 'row' | 'column',
  itemId: string,
  containerId: string,
  index: number,
  element: ButtonElement<Msg> = h.button,
) {
  const drag = which === 'row' ? model.rowDrag : model.columnDrag;
  const { role: _role, 'data-sortable-id': _sortable, ...attrs } = draggableAttributes(itemId);
  const item = { itemId, containerId, index };
  return element
    .attr(which === 'row' ? 'data-row-handle' : 'data-column-handle', '')
    .attrs(attrs)
    .style(draggableStyle)
    .on('pointerdown', ({ button, x, y }) => {
      const event = draggablePress(item, { button, screenX: x, screenY: y });
      return event ? M.MovedDrag({ which, event }) : undefined;
    })
    .on(
      'keydown',
      ({ key }) => {
        const event = draggableKey(drag, item, key);
        return event ? M.MovedDrag({ which, event }) : undefined;
      },
      { preventDefault: true },
    );
}

function BodyCell<R>(
  h: H,
  model: DataTableModel,
  props: EffectProps<R>,
  row: Row<R>,
  column: Column<R>,
  dragIndex: number,
  rest: string | undefined,
  tree: { readonly columnId: string | undefined; readonly continues: boolean },
  lead: boolean,
) {
  const value = row.getValue(column.id);
  const rendered = props.drawCell
    ? props.drawCell(h as Html.H<never>, row.original, column.id)
    : props.renderCell
      ? props.renderCell(row.original, column.id)
      : valueText(value);
  const cell = cellAttributes(model, column, props.size, rest);
  let contents: View.Content<Msg, Scope.Scope> | null = h.span
    .attr('data-slot', 'data-table-text')
    .class(dt.text)
    .children(rendered);
  // The boxes and the grip name the next click (upstream 0a430b9); over the
  // row above, so the pointer passes through to it.
  if (column.id === 'select')
    contents = Tooltip(h, {
      key: `tip-select-${row.id}`,
      props: {
        content: rowSelectTip(row.getIsSelected()),
        shortcut: [...rowSelectKeys],
        side: 'top',
        hoverable: false,
        radius: props.radius,
        disabled: !row.getCanSelect(),
      },
      trigger: (element) =>
        Checkbox(h, {
          element,
          id: `${model.id}-select-${encodeURIComponent(row.id)}`,
          label: `Select row ${row.id}`,
          checked: row.getIsSelected(),
          indeterminate: !row.getIsSelected() && row.getIsSomeSelected(),
          disabled: !row.getCanSelect(),
          onToggle: (selected) => M.ToggledRow({ rowId: row.id, selected }),
          size: props.size,
          radius: props.radius,
        }),
    });
  else if (column.id === 'drag')
    contents =
      props.reorderRows && row.depth === 0
        ? Tooltip(h, {
            key: `tip-handle-${row.id}`,
            props: {
              content: rowMoveTip,
              shortcut: rowMoveKeys(),
              side: 'top',
              hoverable: false,
              radius: props.radius,
            },
            trigger: (element) =>
              Button(h, {
                element: DragHandle(
                  h,
                  model,
                  'row',
                  rowItemId(model.id, row.id),
                  model.rowDrag.id,
                  dragIndex,
                  element,
                ),
                label: `Move row ${row.id}`,
                className: `${dt.rowHandle} -my-(--table-cell-py) hidden h-[calc(1lh+2*var(--table-cell-py))] w-4 cursor-grab touch-none items-center justify-center text-foreground outline-none select-none [[data-row-reorder=true]_&]:flex [&>span:first-child]:hidden ${props.size === 'compact' ? '[&_svg]:size-3.5' : '[&_svg]:size-4'}`,
                children: Icon<Msg>('grip-vertical', props.icons),
                variant: 'ghost',
                size: 'icon-compact',
                radius: props.radius,
              }),
          })
        : null;
  else if (column.id !== 'actions') {
    const editor = CellEditor(h, model, props, row, column, rendered, lead);
    if (editor) contents = editor;
  }
  if (column.id === 'actions')
    contents = ActionMenu(h, model, props, `row-${row.id}`, {
      label: 'Row actions',
      trigger: iconTrigger(h, 'Row actions', 'more-horizontal', props, 'icon-compact'),
      icon: 'more-horizontal',
      chevron: false,
      placement: 'bottom-end',
      popupAttributes: { 'data-table-row-menu': '' },
      items: (props.rowActions ?? []).map((item) => ({
        value: action({ _tag: 'RowAction', rowId: row.id, action: item.value }),
        label: item.label,
        shortcut: item.shortcut,
        destructive: item.destructive,
        disabled: item.disabled,
      })),
    });
  const inTree = tree.columnId === column.id;
  const editor = metaOf(column).editor;
  return TableCell(h)
    .key(column.id)
    .class(
      tableStyle.cell(metaOf(column).className),
      dt.cell,
      props.editable && typeof editor === 'object' && editor.type === 'number'
        ? dt.numberEditor
        : '',
      cell.attrs['data-pin-edge'] ? dt.pinEdgeClass(cell.attrs['data-pin-edge']) : '',
    )
    .attrs({
      ...cell.attrs,
      'data-tree': inTree ? '' : undefined,
      'data-text-editor': isCellText(
        props.editable,
        editor,
        model.columnLines[column.id] ?? metaOf(column).lines ?? 1,
        model.linkEditor === JSON.stringify([row.id, column.id]),
      )
        ? ''
        : undefined,
      'data-check-revealed':
        column.id === 'select' ? String(row.getIsSelected() || row.getIsSomeSelected()) : undefined,
    })
    .style(cell.style)
    .children(...(inTree ? TreeCell(h, row, props, tree.continues, contents) : [contents]));
}

function TableFrame<R>(
  h: H,
  model: DataTableModel,
  props: EffectProps<R>,
  emptyAction: View.Content<Msg, Scope.Scope> | undefined,
) {
  const instance = engine(props, drawnState(model, props)),
    columns = drawnColumns(instance);
  const allRows = displayedRows(instance, model.heldOrder);
  const rows = admittedRows(allRows, model.mountedRows);
  const carried = new Set(carriedRows(model, rows).map((row) => row.id));
  const dragIndices = new Map(
    rows.filter((row) => row.depth === 0).map((row, index) => [row.id, index]),
  );
  const heldHead = columns.findIndex((column) => model.open[`menu-header-${column.id}`]);
  const rest = restColumn(instance, !!props.resizeColumns);
  const markers = markerColumns(columns, props);
  const expanderId = instance.getCanSomeRowsExpand()
    ? columns.find((column) => !utilityColumns.has(column.id))?.id
    : undefined;
  const scroll = ScrollAreaDecoration(h, {
    orientation: props.fill ? 'both' : 'horizontal',
    radius: props.radius,
    viewportFocusable: false,
    className: dt.frameClasses(!!props.fill),
  });
  const interactive =
    props.rowClickable ||
    props.editable ||
    props.reorderRows ||
    props.rowActions?.length ||
    columns.some((c) => c.id === 'select') ||
    !!props.getSubRows;
  const skeleton = (i: number) =>
    TableRow(h)
      .key(`skeleton-${i}`)
      .children(
        ...columns.map((column, j) => {
          const cell = cellAttributes(model, column, props.size, rest);
          return TableCell(h)
            .key(column.id)
            .class(
              tableStyle.cell(),
              cell.attrs['data-pin-edge'] ? dt.pinEdgeClass(cell.attrs['data-pin-edge']) : '',
            )
            .attrs(cell.attrs)
            .style(cell.style)
            .children(
              h.span
                .attr('data-slot', 'data-table-skeleton-slot')
                .class(dt.skeletonSlot)
                .children(
                  h.span
                    .attr('data-slot', 'data-table-skeleton')
                    .class(dt.skeleton)
                    .attr('aria-hidden', 'true')
                    .style({ width: `${[72, 56, 88, 64, 48, 80, 60][(i + j) % 7]}%` }),
                ),
            );
        }),
      );
  const bodyRow = (row: Row<R>, index: number) =>
    TableRow(h, { index })
      .key(row.id)
      .id(rowItemId(model.id, row.id))
      .attrs({
        'data-row-id': row.id,
        'data-expandable': String(row.getCanExpand()),
        'data-expanded': String(row.getIsExpanded()),
        'data-parent-id': row.parentId || undefined,
        'data-depth': String(row.depth),
        'data-subrows-continue': String((rows[index + 1]?.depth ?? 0) > 0),
        'data-selected': String(row.getIsSelected()),
        'data-row-carried': carried.has(row.id) ? '' : undefined,
        'data-context-open': model.context?.rowId === row.id ? '' : undefined,
        'data-selectable': String(row.getCanSelect() && columns.some((c) => c.id === 'select')),
        'aria-selected': `${row.getIsSelected()}`,
        tabindex: interactive ? (index === 0 ? '0' : '-1') : undefined,
      })
      .children(
        ...columns.map((column) =>
          BodyCell(
            h,
            model,
            props,
            row,
            column,
            dragIndices.get(row.id) ?? -1,
            rest,
            {
              columnId: expanderId,
              continues: (rows[index + 1]?.depth ?? 0) > 0,
            },
            index === 0,
          ),
        ),
      );
  const filters = model.table.columnFilters.length;
  const bodies = props.loading
    ? [
        TableBody(h)
          .key('loading')
          .children(
            ...Array.from(
              { length: props.loadingRows ?? instance.getState().pagination.pageSize },
              (_, i) => skeleton(i),
            ),
          ),
      ]
    : rows.length
      ? groupsOf(rows).map((group) =>
          TableBody(h)
            .key(group.id)
            .attrs({
              'data-row-group': group.id,
              ...(props.reorderRows && model.columnDrag.dragState._tag === 'Idle'
                ? sortableAttributes(rowItemId(model.id, group.id))
                : {}),
            })
            .children(...group.rows.map(({ row, index }) => bodyRow(row, index))),
        )
      : [
          TableBody(h)
            .key('empty')
            .children(
              TableEmpty(h, {
                columns: Math.max(1, columns.length),
                title: props.empty?.title ?? 'No results',
                description:
                  props.empty?.description ??
                  (filters ? 'Remove a filter to see more.' : undefined),
                rows: Math.max(
                  1,
                  Math.min(instance.getState().pagination.pageSize, props.data.length),
                ),
                action: (emptyAction ??
                  props.empty?.action ??
                  (filters
                    ? Button(h, {
                        children: filters === 1 ? 'Clear filter' : 'Clear filters',
                        onPress: M.ClickedClearFilters(),
                        variant: 'secondary',
                        size: props.size,
                        radius: props.radius,
                      })
                    : undefined)) as View.Input<Msg> | undefined,
              }),
            ),
        ];
  const surface = Table(h, {
    size: props.size,
    radius: props.radius,
    snapKey: JSON.stringify(model.table.expanded),
    heldHeadIndex: props.fill || heldHead < 0 ? null : heldHead,
    hideHeadHighlight: isDragging(model.columnDrag),
    selectionMirrors: frozenMirrorIds(model.id),
    hoverMarkers: HoverMarkers(h, rows, columns, props),
    onHighlightFrame: highlightFrame,
    selectedIndices: props.loading
      ? []
      : rows.flatMap((row, index) => (row.getIsSelected() && !carried.has(row.id) ? [index] : [])),
    hover:
      model.columnDrag.dragState._tag === 'Dragging' ? false : (props.rowHover ?? !!interactive),
    rootClassName: scrollViewport(
      'both',
      scrollClasses(
        !!props.fill,
        columns.some((column) => !!column.getIsPinned()),
      ),
    ),
    rootAttributes: {
      'data-slot': 'scroll-area-viewport',
      tabindex: '-1',
      'data-hold-row-highlight': String(model.rowDrag.dragState._tag === 'Dragging'),
      'data-frozen-id': model.id,
      'data-selection-column': String(columns.some((column) => column.id === 'select')),
      'data-row-reorder': String(markers.reorder),
      'data-fast-selection': String(!!model.selectDrag?.moving),
      'data-carried-check': String(markers.boxLeft >= 0 && props.rowHover !== false),
    },
  })
    .class(tableStyle.element(dt.element))
    .attrs({
      'aria-label': props.label,
      'aria-busy': `${!!props.loading}`,
      ...(props.reorderRows || props.reorderColumns
        ? (({ role: _role, ...attrs }) => attrs)(
            droppableAttributes(
              model.columnDrag.dragState._tag !== 'Idle' || !props.reorderRows
                ? model.columnDrag.id
                : model.rowDrag.id,
            ),
          )
        : {}),
    })
    .style({
      minWidth: `${instance.getTotalSize() - (props.size === 'compact' && columns.some((column) => column.id === 'actions') ? 4 : 0)}px`,
    })
    .children(HeaderRow(h, model, props, instance), ...bodies);
  return scroll.root.children(
    surface,
    h.div
      .attr('data-slot', 'data-table-frozen')
      .class('contents')
      .attrs({ 'aria-hidden': 'true', inert: '' })
      .onMount(RunFrozen({})),
    ...scroll.tracks,
  );
}

/** Body rows grouped under their top-level row, as the Foldkit port groups
 * them: one tbody per root row keeps its expanded descendants together. */
function groupsOf<R>(rows: readonly Row<R>[]) {
  const groups: { id: string; rows: { row: Row<R>; index: number }[] }[] = [];
  rows.forEach((row, index) => {
    if (!groups.length || row.depth === 0) groups.push({ id: row.id, rows: [] });
    groups[groups.length - 1]!.rows.push({ row, index });
  });
  return groups;
}

/** The component behind `DataTable`. */
function reportedState(model: DataTableModel, manual: EffectProps['manual']) {
  const view = captureView(model);
  return {
    view: manual ? { ...view, sorting: manual.sorting } : view,
    pageSize: manual?.pageSize ?? model.table.pagination.pageSize,
  };
}

export const FluidDataTable = Html.component({
  name: 'FluidDataTable',
  props: DataTableProps,
  model: DataTableModel,
  message: M,
  events: DataTableEvents,
  slots: ['toolbar', 'views', 'filterActions', 'emptyAction', 'tools'],
}).make({
  init: ({ props }) => initModel(props.config, props.id),
  update: ($, message) => {
    const props = $.props.config;
    const applied = (result: Applied) => {
      const step = $.set(result.model);
      const emitted = result.emit ? step.emit(result.emit) : step;
      const focused = result.focus ? emitted.run(FocusElement.make({ id: result.focus })) : emitted;
      const drag = result.drag;
      if (!drag) return focused;
      const commands = dragCommands(drag.step, (event) =>
        M.MovedDrag({ which: drag.which, event }),
      );
      return commands.reduce((acc, command) => acc.run(command), focused);
    };
    const act = (action: TableAction) => applied(apply($.model, props, action));
    const change = (fn: Parameters<typeof withTable>[2]) => $.set(withTable($.model, props, fn));
    // The menu closing: focus stays on the Actions button only when a key
    // pressed it.
    const settles = $.model.actionsOpen && !returnsToActionsButton($.model.actionsKeyed);
    return M.match(message, {
      ReportedTable: ({ action }) => act(action),
      PickedMenuAction: ({ value }) => act(JSON.parse(value) as TableAction),
      ToggledAllRows: ({ selected }) => change((table) => T.selectAll(table, selected)),
      ToggledRow: ({ rowId, selected }) => act({ _tag: 'RowSelected', rowId, selected }),
      UpdatedSearch: ({ query }) => change((table) => T.search(table, query, props.searchColumn)),
      ClickedSearch: () =>
        $.model.searchOpen
          ? $.evolve({ searchOpen: false })
          : $.evolve({ searchOpen: true }).run(
              FocusElement.make({ id: `${$.model.id}-g${$.model.generation}-search` }),
            ),
      BlurredSearch: () => $.evolve({ searchOpen: false }),
      // The reader's own press; a new filter showing the row doesn't emit.
      ClickedFilters: () =>
        $.evolve({ filtersHidden: (hidden) => !hidden }).emit(
          DataTableEvents.FiltersHiddenChanged({ hidden: !$.model.filtersHidden }),
        ),
      ClickedRemoveFilter: ({ columnId }) => act({ _tag: 'FilterRemoved', columnId }),
      PickedFilterDate: ({ columnId, value }) =>
        change((table) =>
          T.pickDateFilter(
            table,
            columnId,
            value._tag === 'Range'
              ? {
                  kind: 'range',
                  from: Option.getOrUndefined(value.from),
                  to: Option.getOrUndefined(value.to),
                }
              : { kind: 'single', day: value._tag === 'Single' ? value.date : undefined },
          ),
        ),
      ClickedClearFilters: () => act({ _tag: 'FiltersCleared' }),
      PickedPageSize: ({ size }) => act({ _tag: 'PageSizeChanged', size: Number(size) }),
      ClickedPage: ({ page }) => act({ _tag: 'PageChanged', page }),
      ClickedClearSelection: () => change((table) => T.clearSelection(table)),
      PressedSelectionKey: ({ key, command }) =>
        key === 'Escape'
          ? change((table) => T.clearSelection(table))
          : command
            ? act({ _tag: 'ActionsOpened' })
            : $.model,
      ClickedSelectionActions: () => act({ _tag: 'ActionsOpened' }),
      KeyedSelectionActions: () => act({ _tag: 'ActionsOpened', keyed: true }),
      OpenedPopup: ({ key }) => $.evolve({ open: (open) => ({ ...open, [key]: true }) }),
      ClosedPopup: ({ key }) =>
        $.evolve({
          open: (open) => {
            const next = { ...open };
            delete next[key];
            return next;
          },
        }),
      FocusedEditor: () => act({ _tag: 'EditStarted' }),
      BlurredLinkEditor: () => $.evolve({ linkEditor: null }),
      UpdatedCell: ({ rowId, columnId, value }) =>
        act({ _tag: 'CellEdited', rowId, columnId, value }),
      MovedDrag: ({ which, event }) => applied(dragged($.model, props, which, event)),
      ClickedConfirmMove: () => {
        const pending = $.model.pendingMove;
        if (!pending) return $.model;
        const next = withTable($.model, props, (table) => table.resetSorting(true));
        return $.set({ ...next, pendingMove: null, confirmOpen: false }).emit(
          DataTableEvents.RowsReordered(pending),
        );
      },
      ClickedCancelMove: () => $.evolve({ pendingMove: null, confirmOpen: false }),
      RequestedCloseConfirm: () => $.evolve({ pendingMove: null, confirmOpen: false }),
      RequestedCloseActions: () => {
        const closed = $.evolve({ actionsOpen: false });
        return settles ? closed.run(SettleActionsFocus.make({ id: $.model.id })) : closed;
      },
      PickedSelectionAction: ({ value }) => {
        const ids = T.selectedLeafIds(engine(props, $.model.table));
        const closed = $.evolve({ actionsOpen: false }).emit(
          DataTableEvents.SelectionAction({ rowIds: ids, action: value }),
        );
        return settles ? closed.run(SettleActionsFocus.make({ id: $.model.id })) : closed;
      },
      PickedContextAction: ({ value }) =>
        $.model.context
          ? $.evolve({ context: null })
              .emit(DataTableEvents.RowAction({ rowId: $.model.context.rowId, action: value }))
              .run(FocusElement.make({ id: $.model.context.returnFocusId }))
          : $.model,
      RequestedCloseContext: () => {
        const back = $.model.context?.returnFocusId;
        const closed = $.evolve({ context: null });
        return back ? closed.run(FocusElement.make({ id: back })) : closed;
      },
      RequestedOpenConfirm: () => $.model,
      ChangedData: () => change((table) => T.syncPage(table, $.model.table.pagination.pageIndex)),
      AppliedRequest: () => {
        const request = $.props.request;
        if (!request) return $.model;
        return typeof request.apply === 'function'
          ? $.set(request.apply($.model))
          : act(request.apply);
      },
      ReportedState: () =>
        $.emit(DataTableEvents.StateChanged(reportedState($.model, props.manual))),
    });
  },
  subscriptions: ({ model, props }) => [
    ...dragSubscriptions('rows', model.rowDrag, (event) => M.MovedDrag({ which: 'row', event })),
    ...dragSubscriptions('columns', model.columnDrag, (event) =>
      M.MovedDrag({ which: 'column', event }),
    ),
    Subscription.make('data', props.config.data.length, () => Stream.make(M.ChangedData())),
    Subscription.make('request', props.request?.revision ?? 0, (revision) =>
      revision ? Stream.make(M.AppliedRequest()) : Stream.empty,
    ),
    Subscription.make('state', JSON.stringify(reportedState(model, props.config.manual)), () =>
      Stream.make(M.ReportedState()),
    ),
  ],
  view: (h, model) => {
    const props = h.props.config;
    const original = engine(props, model.table);
    const instance = engine(props, drawnState(model, props));
    const tools = h.props.slotted.tools;
    const toolbar =
      props.title || props.filters || props.viewOptions || props.search || tools
        ? h.div
            .attr('data-slot', 'data-table-toolbar')
            .class(dt.toolbar)
            .children(
              props.title ? TitlePart(h, props, instance) : null,
              h.span.class('ml-auto'),
              h.div
                .attr('data-slot', 'data-table-tools')
                // With the parent's own tools, a group that ends the row
                // (upstream ToolsGroup); else the tools sit in the toolbar.
                .class(tools ? dt.toolsGroup : dt.tools)
                .children(
                  props.filters ? FiltersPart(h, model, props, instance) : null,
                  props.viewOptions ? ViewOptionsPart(h, model, props, instance) : null,
                  props.search ? SearchPart(h, model, props) : null,
                  tools ? h.slots.tools : null,
                ),
            )
        : null;
    const allRows = displayedRows(instance, model.heldOrder);
    const rows = admittedRows(allRows, model.mountedRows);
    return DataTableSurface(h)
      .ffDataTableExpansion(JSON.stringify(model.table.expanded))
      .attr('data-ff-table', '')
      .attr('data-row-admission', admissionIds(allRows, rows, model.mountedRows, !!props.loading))
      .attr('data-loading', String(!!props.loading))
      .class(dt.root, props.className ?? '')
      .id(model.id)
      .attrs({
        'data-generation': String(model.generation),
        'data-column-sizing': JSON.stringify(
          sizingConfig(
            original,
            props,
            model.generation,
            model.sizingFromSkeleton,
            model.columnLines,
          ),
        ),
        'data-row-clickable': String(!!props.rowClickable),
        'data-row-actions': String(!!props.rowActions?.length),
        'data-reorder-columns': String(!!props.reorderColumns),
        'data-selected-count': String(instance.getSelectedRowModel().flatRows.length),
        'data-size': props.size ?? 'default',
        'data-radius': props.radius ?? 'rounded',
        'data-fill': String(!!props.fill),
        'data-align':
          props.cellAlign === 'auto' || !props.cellAlign
            ? instance
                .getVisibleLeafColumns()
                .some((c) => (model.columnLines[c.id] ?? metaOf(c).lines ?? 1) !== 1)
              ? 'top'
              : 'center'
            : props.cellAlign,
      })
      .onMount(RunDataTable({}).pipe(Mount.map((event) => M.ReportedTable({ action: event }))))
      .children(
        new Html.Element<Msg>('style').children(PIN_CSS),
        h.props.header
          ? h.props.header(
              h,
              SearchPart(h, model, props),
              ViewOptionsPart(h, model, props, instance),
            )
          : h.props.slotted.toolbar
            ? h.slots.toolbar
            : toolbar,
        h.slots.views,
        props.filters ? FilterChips(h, model, props, instance, h.slots.filterActions) : null,
        TableFrame(h, model, props, h.props.slotted.emptyAction ? h.slots.emptyAction : undefined),
        props.pagination !== false ? PaginationPart(h, model, props, instance) : null,
        props.selectionBar !== false ? SelectionBarPart(h, model, props, instance) : null,
        ...Ghosts(h, model, instance),
        model.context
          ? Dropdown(h, {
              key: `context-${model.contextRequest}`,
              props: {
                label: 'Row actions',
                items: (props.rowActions ?? []).map((item) => ({
                  value: item.value,
                  label: item.label,
                  shortcut: item.shortcut,
                  destructive: item.destructive,
                  disabled: item.disabled,
                })),
                size: props.size,
                radius: props.radius,
                defaultOpen: true,
              },
              menuWidth: 224,
              chevron: false,
              onPick: (value) => M.PickedContextAction({ value }),
              onClosed: () => M.RequestedCloseContext(),
              // The menu opens at the pointer: a zero-size anchor there.
              trigger: (element) =>
                element
                  .attr('data-slot', 'data-table-context-anchor')
                  .class('')
                  .attrs({ tabindex: '-1', 'aria-hidden': 'true' })
                  .style({
                    position: 'fixed',
                    left: `${model.context!.x}px`,
                    top: `${model.context!.y}px`,
                    width: '0',
                    height: '0',
                    padding: '0',
                    border: '0',
                    opacity: '0',
                  }),
            })
          : null,
        model.actionsOpen
          ? Dialog(h, {
              key: 'selection-actions',
              open: true,
              onRequestOpen: M.ClickedSelectionActions(),
              onRequestClose: M.RequestedCloseActions(),
              title: 'Selection actions',
              description: 'Search for a command to run.',
              hideTrigger: true,
              hideHeader: true,
              showCloseButton: false,
              width: 'lg',
              position: 'top',
              className: commandStyle.dialog,
              size: props.size,
              radius: props.radius,
              icons: props.icons,
              content: () =>
                CommandMenu(h, {
                  props: {
                    items: (props.selectionActions ?? []).map((item) => ({
                      value: item.value,
                      label: item.label,
                      shortcut: item.shortcut,
                      destructive: item.destructive,
                      disabled: item.disabled,
                    })),
                    inDialog: true,
                  },
                  onSelect: (value) => M.PickedSelectionAction({ value }),
                  placeholder: `Act on ${instance.getSelectedRowModel().flatRows.length} rows…`,
                  size: props.size,
                  radius: props.radius,
                  icons: props.icons,
                  footer: true,
                }),
            })
          : null,
        model.confirmOpen
          ? Dialog(h, {
              key: 'confirm-move',
              open: true,
              onRequestOpen: M.RequestedOpenConfirm(),
              onRequestClose: M.RequestedCloseConfirm(),
              title: 'Remove sorting to reorder rows?',
              description: 'The sort decides the row order. Remove it to keep your new order.',
              hideTrigger: true,
              size: props.size,
              radius: props.radius,
              icons: props.icons,
              footer: () =>
                h.div.class('flex justify-end gap-2').children(
                  Button(h, {
                    children: 'Cancel',
                    onPress: M.ClickedCancelMove(),
                    variant: 'ghost',
                    size: props.size,
                    radius: props.radius,
                  }),
                  Button(h, {
                    children: 'Remove sorting and move',
                    onPress: M.ClickedConfirmMove(),
                    size: props.size,
                    radius: props.radius,
                  }),
                ),
            })
          : null,
      );
  },
});

type DataTableEvent = typeof DataTableEvents.Type;
/** The parent's message for each table event it hears; the rest are dropped. */
export type DataTableHandlers<Parent> = {
  readonly [K in DataTableEvent['_tag']]?: (
    event: Extract<DataTableEvent, { readonly _tag: K }>,
  ) => Parent | undefined;
};
/** Content from the parent, which may send its messages. */
export interface DataTableSlots<Parent> {
  readonly toolbar?: View.Content<Parent, Scope.Scope>;
  readonly views?: View.Content<Parent, Scope.Scope>;
  readonly filterActions?: View.Content<Parent, Scope.Scope>;
  readonly emptyAction?: View.Content<Parent, Scope.Scope>;
  /** The parent's own controls, last in the toolbar's tools (after the search). */
  readonly tools?: View.Content<Parent, Scope.Scope>;
}
export interface DataTableOptions<Parent, R> {
  readonly key?: string;
  readonly id: string;
  readonly props: EffectProps<R>;
  readonly onEmit?: DataTableHandlers<Parent>;
  readonly slots?: DataTableSlots<Parent>;
  /** See DataTableProps.request. */
  readonly request?: DataTableRequest;
  /** See DataTableProps.header. */
  readonly header?: DataTableHeader;
}

/** A Fluid data table over TanStack Table. */
export function DataTable<Parent, R>(h: Html.H<Parent>, options: DataTableOptions<Parent, R>) {
  const on = options.onEmit ?? {};
  const relay =
    <K extends DataTableEvent['_tag']>(tag: K) =>
    (event: Extract<DataTableEvent, { readonly _tag: K }>) =>
      (
        on[tag] as
          | ((event: Extract<DataTableEvent, { readonly _tag: K }>) => Parent | undefined)
          | undefined
      )?.(event);
  const slots = options.slots ?? {};
  // Slot content goes in as nodes: tsc can't check the parent's element
  // builders against the slot types while Parent is generic ("excessively
  // deep"); a Node carries the same Parent and nothing else.
  const node = (content: View.Content<Parent, Scope.Scope> | undefined) =>
    content === undefined ? null : View.toNode(content);
  return FluidDataTable(h, {
    key: options.key,
    props: {
      id: options.id,
      config: options.props as EffectProps<unknown>,
      slotted: { toolbar: !!slots.toolbar, emptyAction: !!slots.emptyAction, tools: !!slots.tools },
      request: options.request,
      header: options.header,
    },
    onEmit: {
      RequestedQuery: relay('RequestedQuery'),
      CellEdited: relay('CellEdited'),
      RowActivated: relay('RowActivated'),
      RowAction: relay('RowAction'),
      SelectionAction: relay('SelectionAction'),
      RowsReordered: relay('RowsReordered'),
      Undo: relay('Undo'),
      Redo: relay('Redo'),
      StateChanged: relay('StateChanged'),
      FiltersHiddenChanged: relay('FiltersHiddenChanged'),
    },
    slots: {
      toolbar: node(slots.toolbar),
      views: node(slots.views),
      filterActions: node(slots.filterActions),
      emptyAction: node(slots.emptyAction),
      tools: node(slots.tools),
    },
  });
}
