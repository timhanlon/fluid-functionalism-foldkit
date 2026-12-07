import { admittedRows, admissionIds } from '../../shared/data-table/row-admission';
import { PIN_CSS } from '../../shared/data-table/pin-css';
import * as dt from '../../shared/data-table/classes';
import * as CellText from '../../shared/data-table/cell-text';
// Ported from mickadesign/fluid-functionalism at f801409896c2bb3f34c67a82e1e70c3dd3f47c8e:
// registry/default/data-table.tsx. Interaction state belongs to Foldkit; table
// calculations use the same TanStack core as the source React adapter.
import { scrollClasses } from '../../shared/data-table/classes';
import { DragAndDrop } from '@foldkit/ui';
import { Submodel } from 'foldkit';
import { Option } from 'effect';
import {
  childAttributes,
  type Attribute,
  type ChildAttribute,
  type Html,
  type HtmlBuilder,
} from 'foldkit/html';
import type { Column, Row, Table as Engine } from '@tanstack/table-core';
import * as Table from '../table';
import * as ContextMenu from '../context-menu';
import * as Button from '../button';
import * as Input from '../input';
import * as Textarea from '../textarea';
import * as Checkbox from '../checkbox';
import * as DatePicker from '../date-picker';
import * as Calendar from '../calendar';
import * as Combobox from '../combobox';
import { icon } from '../icons';
import {
  engine,
  metaOf,
  utilityColumns,
  drawnColumns,
  displayedRows,
} from '../../shared/data-table/engine';
import {
  Message,
  type Model,
  action,
  dateModel,
  numberModel,
  tagsModel,
  tooltipModel,
} from './state';
import * as Tooltip from '../tooltip';
import {
  rowMoveKeys,
  rowMoveTip,
  rowSelectKeys,
  rowSelectTip,
  selectAllTip,
} from '../../shared/data-table/tooltips';
import type { ColumnDef } from '../../shared/data-table/types';
import type { Props } from './view-types';
import * as Parts from './parts';
import { optionOf, filterOf, emptyFilter } from '../../shared/data-table/filters';
import { Mounted } from './runtime';
import { restColumn, sizingConfig } from '../../shared/data-table/sizing';
import { MIN_COLUMN_WIDTH } from '../../shared/data-table/transitions';
import { Surface } from './expansion';
import { carriedRows, ghosts } from './drag';
import { hoverMarkers, markerColumns } from './hover-markers';
import * as Frozen from './frozen';
import * as ScrollArea from '../scroll-area';
import * as Tree from './tree';
import * as Dropdown from '../dropdown';
import * as Dialog from '../dialog';
import * as Actions from '../command-menu/dialog';
export { Model, Message, OutMessage, init, update, subscriptions, moveRows } from './state';
export { engine } from '../../shared/data-table/engine';
export * from '../../shared/data-table/types';
export type { Action, Props } from './view-types';
export {
  search,
  title,
  filters,
  filterChips,
  viewOptions,
  pagination,
  selectionBar,
} from './parts';

export { selectColumn, rowHandleColumn, rowActionsColumn } from '../../shared/data-table/columns';

function pinEdge(
  column: Pick<Column<unknown>, 'getIsPinned' | 'getIsLastColumn' | 'getIsFirstColumn'>,
) {
  const pinned = column.getIsPinned();
  return pinned &&
    (pinned === 'left' ? column.getIsLastColumn('left') : column.getIsFirstColumn('right'))
    ? pinned
    : undefined;
}
function pinClass(column: Parameters<typeof pinEdge>[0]) {
  const edge = pinEdge(column);
  return edge ? dt.pinEdgeClass(edge) : '';
}

/** A tooltip naming what the next click on a leading column's control does
 * (upstream 0a430b9). Pointer only: the trigger drops the tooltip's focus
 * and Escape handlers, so arrow keys or Escape's refocus landing on a box
 * open nothing and Escape stays the table's (clearing the selection). */
function leadingTip(
  model: Model,
  props: Props<unknown>,
  key: string,
  content: string,
  shortcut: readonly string[],
  disabled: boolean,
  trigger: (attributes: readonly ChildAttribute[]) => Html,
  h: HtmlBuilder<Message>,
): Html {
  return h.submodel({
    slotId: `tip-${key}`,
    model: tooltipModel(model, key),
    view: Tooltip.view,
    toParentMessage: (message) => Message.Tooltip({ generation: model.generation, key, message }),
    viewInputs: {
      content,
      shortcut,
      side: 'top',
      hoverable: false,
      disabled,
      radius: props.radius,
      renderTrigger: (attributes) =>
        trigger(
          attributes.filter(
            (attribute) =>
              !['OnFocus', 'OnKeyDownPreventDefault', 'Type'].includes(
                (attribute.attribute as { _tag?: string })._tag ?? '',
              ),
          ),
        ),
    },
  });
}

function cellAttributes<T>(
  model: Model,
  column: Column<T>,
  h: HtmlBuilder<Message>,
  size?: 'default' | 'compact',
  rest?: string,
): Attribute<Message>[] {
  const pinned = column.getIsPinned(),
    lines = model.columnLines[column.id] ?? metaOf(column).lines ?? 1;
  const edge = pinEdge(column);
  return [
    h.Key(column.id),
    h.DataAttribute(
      'dragged',
      String(
        DragAndDrop.isDragging(model.columnDrag) &&
          Option.getOrUndefined(DragAndDrop.maybeDraggedItemId(model.columnDrag)) ===
            `${model.id}-column-${encodeURIComponent(column.id)}`,
      ),
    ),
    h.DataAttribute('column', column.id),
    h.DataAttribute('lines', String(lines)),
    ...(pinned ? [h.DataAttribute('pinned', pinned)] : []),
    ...(edge ? [h.DataAttribute('pin-edge', edge)] : []),
    h.Style({
      ...(column.id !== rest
        ? {
            width: `${column.id === 'actions' && size === 'compact' ? column.getSize() - 4 : column.getSize()}px`,
          }
        : {}),
      minWidth: `${column.id === 'actions' && size === 'compact' ? column.getSize() - 4 : column.getSize()}px`,
      ...(pinned === 'left'
        ? { left: `${column.getStart('left')}px` }
        : pinned === 'right'
          ? { right: `${column.getAfter('right')}px` }
          : {}),
    }),
  ];
}
function header<T>(model: Model, props: Props<T>, table: Engine<T>, h: HtmlBuilder<Message>): Html {
  const dataColumns = drawnColumns(table).filter((column) => !utilityColumns.has(column.id));
  const rest = restColumn(table, !!props.resizeColumns);
  return Table.header<Message>(
    {
      children: [
        Table.row<Message>(
          {
            keepRule: props.fill,
            children: drawnColumns(table).map((column, index) => {
              const label = metaOf(column).label ?? String(column.columnDef.header ?? column.id),
                sort = column.getIsSorted();
              const attrs = [
                ...cellAttributes(model, column, h, props.size, rest),
                h.Scope('col'),
                h.Attribute(
                  'aria-sort',
                  sort === 'asc' ? 'ascending' : sort === 'desc' ? 'descending' : 'none',
                ),
              ];
              if (column.id === 'select')
                return Table.head<Message>(
                  {
                    className: `${dt.cell} ${pinClass(column)}`,
                    attributes: [
                      ...attrs,
                      h.DataAttribute(
                        'check-revealed',
                        String(table.getIsAllRowsSelected() || table.getIsSomeRowsSelected()),
                      ),
                    ],
                    children: [
                      leadingTip(
                        model,
                        props as Props<unknown>,
                        'select-all',
                        selectAllTip(table),
                        [],
                        false,
                        (attributes) =>
                          h.span(
                            [...attributes, h.Class(dt.leadingTip)],
                            [
                              Checkbox.view(
                                {
                                  id: `${model.id}-select-all`,
                                  label: 'Select all rows',
                                  checked: table.getIsAllRowsSelected(),
                                  indeterminate: table.getIsSomeRowsSelected(),
                                  onToggle: (selected) => Message.AllSelected({ selected }),
                                  size: props.size,
                                  radius: props.radius,
                                },
                                h,
                              ),
                            ],
                          ),
                        h,
                      ),
                    ],
                  },
                  h,
                );
              if (utilityColumns.has(column.id))
                return Table.head<Message>(
                  {
                    className: `${dt.cell} ${metaOf(column).className ?? ''} ${pinClass(column)}`,
                    attributes: attrs,
                    children: [],
                  },
                  h,
                );
              const drag = props.reorderColumns
                ? DragAndDrop.draggable(
                    {
                      model: model.columnDrag,
                      itemId: `${model.id}-column-${encodeURIComponent(column.id)}`,
                      containerId: model.columnDrag.id,
                      index: dataColumns.findIndex((c) => c.id === column.id),
                      toParentMessage: (message) =>
                        Message.ColumnDrag({ generation: model.generation, message }),
                    },
                    h,
                  )
                : [];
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
                        value: action(
                          Message.Sorted({ columnId: column.id, multi: false, direction: 'asc' }),
                        ),
                      },
                      {
                        label: 'Sort descending',
                        value: action(
                          Message.Sorted({ columnId: column.id, multi: false, direction: 'desc' }),
                        ),
                      },
                      ...(sort
                        ? [
                            {
                              label: 'Clear sort',
                              value: action(
                                Message.Sorted({
                                  columnId: column.id,
                                  multi: false,
                                  direction: 'none',
                                }),
                              ),
                            },
                          ]
                        : []),
                    ]
                  : []),
                ...(props.filters && kind
                  ? [
                      {
                        label: 'Filter',
                        value: action(
                          Message.FilterChanged({
                            columnId: column.id,
                            value: column.getFilterValue() ?? emptyFilter(kind),
                          }),
                        ),
                      },
                    ]
                  : []),
                ...(props.reorderColumns
                  ? [
                      {
                        label: 'Move left',
                        value: action(Message.ColumnMoved({ columnId: column.id, direction: -1 })),
                        disabled: dataColumns[0]?.id === column.id,
                      },
                      {
                        label: 'Move right',
                        value: action(Message.ColumnMoved({ columnId: column.id, direction: 1 })),
                        disabled: dataColumns.at(-1)?.id === column.id,
                      },
                    ]
                  : []),
                ...(column.getCanPin()
                  ? [
                      {
                        label: column.getIsPinned() ? 'Unfreeze columns' : 'Freeze up to here',
                        value: action(
                          Message.ColumnPinned({
                            columnId: column.id,
                            side: column.getIsPinned() ? 'none' : 'left',
                          }),
                        ),
                      },
                    ]
                  : []),
              ];
              return Table.head<Message>(
                {
                  hoverIndex: !props.fill && canMenu ? index : undefined,
                  className: `${dt.cell} ${metaOf(column).className ?? ''} ${pinClass(column)}`,
                  attributes: [
                    ...attrs,
                    ...(canMenu ? [h.DataAttribute('head-action', '')] : []),
                    ...(model.menus[`header-${column.id}`]?.isOpen
                      ? [h.DataAttribute('held', '')]
                      : []),
                    ...(props.reorderColumns &&
                    model.rowDrag.dragState._tag === 'Idle' &&
                    !utilityColumns.has(column.id)
                      ? [
                          ...DragAndDrop.sortable(
                            `${model.id}-column-${encodeURIComponent(column.id)}`,
                          ),
                        ]
                      : []),
                  ],
                  children: [
                    h.div(
                      [h.DataAttribute('slot', 'data-table-heading'), h.Class(dt.heading)],
                      [
                        canMenu
                          ? Parts.menu(
                              model,
                              `header-${column.id}`,
                              {
                                label,
                                items,
                                chevron: false,
                                size: props.size,
                                radius: props.radius,
                                trigger: {
                                  attributes: childAttributes([
                                    h.DataAttribute('slot', 'data-table-header-trigger'),
                                    h.Class(dt.headerTrigger),
                                    h.DataAttribute('sorted', String(!!sort)),
                                  ]),
                                  children: [
                                    h.span(
                                      [
                                        h.DataAttribute('slot', 'data-table-header-label'),
                                        h.Class(dt.headerLabel),
                                      ],
                                      [
                                        metaOf(column).icon
                                          ? icon(metaOf(column).icon!, props.icons, h)
                                          : null,
                                        label,
                                      ],
                                    ),
                                    column.getCanSort()
                                      ? h.span(
                                          [
                                            h.DataAttribute('slot', 'data-table-sort-glyph'),
                                            h.Class(dt.sortGlyph),
                                            h.AriaHidden(true),
                                          ],
                                          [
                                            h.span(
                                              [
                                                h.DataAttribute('slot', 'data-table-sort-arrow'),
                                                h.Class(dt.sortArrow),
                                                h.DataAttribute('sort', sort || 'none'),
                                                h.Style({
                                                  transform: `rotate(${sort === 'desc' ? 180 : 0}deg)`,
                                                }),
                                              ],
                                              [icon('arrow-up', props.icons, h)],
                                            ),
                                          ],
                                        )
                                      : null,
                                  ],
                                },
                              },
                              h,
                            )
                          : h.span(
                              [
                                h.DataAttribute('slot', 'data-table-header-label'),
                                h.Class(dt.headerLabel),
                              ],
                              [label],
                            ),
                        props.reorderColumns
                          ? Button.view<Message>(
                              {
                                label: `Move column ${label}`,
                                children: [icon('grip-vertical', props.icons, h)],
                                variant: 'ghost',
                                size: 'icon-compact',
                                radius: props.radius,
                                className: dt.columnHandle,
                                attributes: [
                                  h.DataAttribute('column-handle', ''),
                                  ...drag.filter(
                                    (attribute) =>
                                      attribute._tag !== 'Role' &&
                                      !(
                                        attribute._tag === 'DataAttribute' &&
                                        attribute.key === 'sortable-id'
                                      ),
                                  ),
                                ],
                              },
                              h,
                            )
                          : null,
                      ],
                    ),
                    props.resizeColumns && column.getCanResize()
                      ? h.span(
                          [
                            h.DataAttribute('slot', 'data-table-resize'),
                            h.Class(dt.resize),
                            h.Role('separator'),
                            h.Tabindex(0),
                            h.AriaLabel(`Resize ${label}`),
                            h.Attribute('aria-orientation', 'vertical'),
                            h.Attribute('aria-valuenow', String(column.getSize())),
                            h.DataAttribute('resize-column', column.id),
                            h.Attribute('aria-valuemin', String(MIN_COLUMN_WIDTH)),
                            h.OnDoubleClick(Message.ColumnReset({ columnId: column.id })),
                            // ← / → step the width in the shared runtime (behaviour.ts).
                          ],
                          [h.span([h.Class(dt.resizeLine)], [])],
                        )
                      : null,
                  ],
                },
                h,
              );
            }),
          },
          h,
        ),
      ],
    },
    h,
  );
}
function valueText(value: unknown): string {
  return Array.isArray(value)
    ? value.join(', ')
    : value instanceof Date
      ? value.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : String(value ?? '');
}
function bodyCell<T>(
  model: Model,
  props: Props<T>,
  row: Row<T>,
  column: Column<T>,
  dragIndex: number,
  tree: Tree.TreeCell,
  h: HtmlBuilder<Message>,
  rest: string | undefined,
  lead: boolean,
): Html {
  const value = row.getValue(column.id),
    editor = metaOf(column).editor;
  const rendered = props.renderCell ? props.renderCell(row.original, column.id) : valueText(value);
  let contents: readonly (Html | string)[] = [
    h.span([h.DataAttribute('slot', 'data-table-text'), h.Class(dt.text)], [rendered]),
  ];
  if (column.id === 'select')
    contents = [
      leadingTip(
        model,
        props as Props<unknown>,
        `select-${row.id}`,
        rowSelectTip(row.getIsSelected()),
        rowSelectKeys,
        !row.getCanSelect(),
        (attributes) =>
          h.span(
            [...attributes, h.Class(dt.leadingTip)],
            [
              Checkbox.view(
                {
                  id: `${model.id}-select-${encodeURIComponent(row.id)}`,
                  label: `Select row ${row.id}`,
                  checked: row.getIsSelected(),
                  indeterminate: !row.getIsSelected() && row.getIsSomeSelected(),
                  disabled: !row.getCanSelect(),
                  onToggle: (selected) => Message.RowSelected({ rowId: row.id, selected }),
                  size: props.size,
                  radius: props.radius,
                },
                h,
              ),
            ],
          ),
        h,
      ),
    ];
  else if (column.id === 'drag')
    contents =
      props.reorderRows && row.depth === 0
        ? [
            leadingTip(
              model,
              props as Props<unknown>,
              `handle-${row.id}`,
              rowMoveTip,
              rowMoveKeys(),
              false,
              (attributes) =>
                h.span(
                  [...attributes, h.Class(dt.leadingTip)],
                  [
                    Button.view<Message>(
                      {
                        label: `Move row ${row.id}`,
                        className: `${dt.rowHandle} -my-(--table-cell-py) hidden h-[calc(1lh+2*var(--table-cell-py))] w-4 cursor-grab touch-none items-center justify-center text-foreground outline-none select-none [[data-row-reorder=true]_&]:flex [&>span:first-child]:hidden ${props.size === 'compact' ? '[&_svg]:size-3.5' : '[&_svg]:size-4'}`,
                        children: [icon('grip-vertical', props.icons, h)],
                        variant: 'ghost',
                        size: 'icon-compact',
                        radius: props.radius,
                        attributes: [
                          h.DataAttribute('row-handle', ''),
                          ...DragAndDrop.draggable(
                            {
                              model: model.rowDrag,
                              itemId: `${model.id}-row-${encodeURIComponent(row.id)}`,
                              containerId: model.rowDrag.id,
                              index: dragIndex,
                              toParentMessage: (message) =>
                                Message.RowDrag({ generation: model.generation, message }),
                            },
                            h,
                          ).filter(
                            (attribute) =>
                              attribute._tag !== 'Role' &&
                              !(
                                attribute._tag === 'DataAttribute' &&
                                attribute.key === 'sortable-id'
                              ),
                          ),
                        ],
                      },
                      h,
                    ),
                  ],
                ),
              h,
            ),
          ]
        : [];
  else if (column.id === 'actions')
    contents = [
      Parts.menu(
        model,
        `row-${row.id}`,
        {
          label: 'Row actions',
          trigger: Parts.iconTrigger(
            'Row actions',
            icon('more-horizontal', props.icons, h),
            props,
            h,
            'icon-compact',
          ),
          icon: icon('more-horizontal', props.icons, h),
          chevron: false,
          placement: 'bottom-end',
          popupAttributes: childAttributes([h.DataAttribute('table-row-menu', '')]),
          size: props.size,
          radius: props.radius,
          items: (props.rowActions ?? []).map((item) => ({
            ...item,
            value: action(Message.RowAction({ rowId: row.id, action: item.value })),
          })),
        },
        h,
      ),
    ];
  else if (props.editable && editor) {
    const type = typeof editor === 'string' ? editor : editor.type;
    const changed = (value: unknown) =>
      Message.CellEdited({ rowId: row.id, columnId: column.id, value });
    const key = JSON.stringify([row.id, column.id]);
    if (type === 'select' && typeof editor === 'object' && editor.type === 'select') {
      contents = [
        Parts.select(
          model,
          `cell-${key}`,
          {
            label: `${column.columnDef.header ?? column.id} for row ${row.id}`,
            value: action(changed(value)),
            items: editor.options
              .map(optionOf)
              .map((o) => ({ label: o.label, value: action(changed(o.value)) })),
            variant: 'borderless',
            size: props.size,
            radius: props.radius,
            triggerTrailing: [],
            valueContent: props.renderCell ? rendered : undefined,
          },
          h,
        ),
      ];
    } else if (
      type === 'number' &&
      typeof editor === 'object' &&
      editor.type === 'number' &&
      editor.options?.length
    ) {
      const values = [
        ...new Set([...editor.options.map(String), ...(value == null ? [] : [String(value)])]),
      ];
      contents = [
        h.submodel({
          slotId: `number-${key}`,
          model: numberModel(model, key),
          view: Combobox.view,
          toParentMessage: (message) =>
            Message.Number({
              key,
              rowId: row.id,
              columnId: column.id,
              generation: model.generation,
              message,
            }),
          viewInputs: {
            items: values.map((value) => ({ value, label: value })),
            value: value == null ? undefined : String(value),
            label: `${column.columnDef.header ?? column.id} for row ${row.id}`,
            creatable: true,
            size: props.size,
            radius: props.radius,
            variant: 'borderless',
            icons: props.icons,
          },
        }),
      ];
    } else if (type === 'date') {
      const date =
        typeof value === 'string' && value
          ? new Date(`${value.slice(0, 10)}T12:00:00`)
          : value instanceof Date
            ? value
            : undefined;
      contents = [
        h.div(
          [
            h.DataAttribute('slot', 'data-table-date-editor'),
            ...(lead ? [h.DataAttribute('date-lead', '')] : []),
            h.Class(lead ? dt.dateEditor : dt.dateEditorMeasured),
          ],
          [
            h.submodel({
              slotId: `date-${key}`,
              model: dateModel(model, key),
              view: DatePicker.view,
              toParentMessage: (message) =>
                Message.Date({
                  generation: model.generation,
                  key,
                  rowId: row.id,
                  columnId: column.id,
                  message,
                }),
              viewInputs: {
                controlled: true,
                value:
                  date && !Number.isNaN(date.getTime())
                    ? Calendar.single(Calendar.fromNative(date))
                    : Calendar.none(),
                label: `${column.columnDef.header ?? column.id} for row ${row.id}`,
                size: props.size,
                radius: props.radius,
                icons: props.icons,
                variant: 'ghost',
                fitLabel: !lead,
              },
            }),
          ],
        ),
      ];
    } else if (type === 'tags') {
      const settings = typeof editor === 'object' && editor.type === 'tags' ? editor : undefined;
      const values = Array.isArray(value) ? value.map(String) : [];
      contents = [
        h.submodel({
          slotId: `tags-${key}`,
          model: tagsModel(model, key),
          view: Combobox.Multi.view,
          toParentMessage: (message) =>
            Message.Tags({
              generation: model.generation,
              key,
              rowId: row.id,
              columnId: column.id,
              message,
            }),
          viewInputs: {
            values,
            items: [...new Set([...(settings?.options ?? []), ...values])].map((value) => ({
              value,
              label: value,
            })),
            label: `${column.columnDef.header ?? column.id} for row ${row.id}`,
            size: props.size,
            radius: props.radius,
            icons: props.icons,
            variant: 'borderless',
            creatable: settings?.creatable,
          },
        }),
      ];
    } else if (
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
      contents = [
        h.div(
          [
            h.DataAttribute('slot', 'data-table-link-field'),
            h.Class(dt.linkField),
            h.DataAttribute('link-editor', key),
          ],
          [
            h.a(
              [
                h.Href(href),
                h.DataAttribute('slot', 'data-table-link'),
                h.Class(dt.link),
                h.Attribute('aria-keyshortcuts', 'F2'),
              ],
              [text || editor.placeholder || ''],
            ),
          ],
        ),
      ];
    } else if (
      type === 'text' &&
      (model.columnLines[column.id] ?? metaOf(column).lines ?? 1) !== 1
    ) {
      contents = [
        Textarea.view(
          {
            className: `min-h-[1lh] p-0 border-transparent bg-transparent shadow-none text-[length:inherit] leading-[inherit] ${(model.columnLines[column.id] ?? metaOf(column).lines) === 2 ? 'max-h-[2lh]' : 'max-h-[400px]'}`,
            id: `${model.id}-cell-${encodeURIComponent(key)}`,
            value: valueText(value),
            ariaLabel: `${column.columnDef.header ?? column.id} for row ${row.id}`,
            onInput: changed,
            size: props.size,
            radius: props.radius,
            attributes: [h.OnFocus(Message.EditStarted())],
          },
          h,
        ),
      ];
    } else if (type === 'text') {
      // One line: raised and grown past the cell while it's typed in
      // (shared/data-table/cell-text.ts); at rest, the text cut short.
      const text = valueText(value),
        placeholder =
          typeof editor === 'object' && editor.type === 'text' ? editor.placeholder : undefined;
      contents = [
        h.div(
          [h.DataAttribute('slot', 'data-table-cell-text'), h.Class(CellText.box)],
          [
            h.textarea([
              h.Id(`${model.id}-cell-${encodeURIComponent(key)}`),
              h.DataAttribute('cell-text', ''),
              h.Class(CellText.field(props.radius)),
              h.Rows(1),
              h.Value(text),
              h.AriaLabel(`${column.columnDef.header ?? column.id} for row ${row.id}`),
              ...(placeholder ? [h.Placeholder(placeholder)] : []),
              h.OnInput(changed),
              h.OnFocus(Message.EditStarted()),
              ...(model.linkEditor === key ? [h.OnBlur(Message.LinkEditEnded())] : []),
            ]),
            h.span(
              [h.Class(CellText.rest), h.DataAttribute('empty', String(!text)), h.AriaHidden(true)],
              [text || placeholder || ''],
            ),
          ],
        ),
      ];
    } else
      contents = [
        Input.view(
          {
            id: `${model.id}-cell-${encodeURIComponent(key)}`,
            value: valueText(value),
            type: type === 'number' ? 'number' : 'text',
            onInput: (v) => changed(type === 'number' ? (v === '' ? null : Number(v)) : v),
            ariaLabel: `${column.columnDef.header ?? column.id} for row ${row.id}`,
            size: props.size,
            radius: props.radius,
            attributes: [
              h.OnFocus(Message.EditStarted()),
              ...(model.linkEditor === key ? [h.OnBlur(Message.LinkEditEnded())] : []),
            ],
          },
          h,
        ),
      ];
  }
  if (tree.columnId === column.id)
    contents = Tree.cell(model, row, props, tree.continues, contents, h);
  return Table.cell<Message>(
    {
      className: `${dt.cell} ${props.editable && typeof editor === 'object' && editor.type === 'number' ? dt.numberEditor : ''} ${metaOf(column).className ?? ''} ${pinClass(column)}`,
      attributes: [
        ...cellAttributes(model, column, h, props.size, rest),
        ...(tree.columnId === column.id ? [h.DataAttribute('tree', '')] : []),
        ...(CellText.isCellText(
          props.editable,
          editor,
          model.columnLines[column.id] ?? metaOf(column).lines ?? 1,
          model.linkEditor === JSON.stringify([row.id, column.id]),
        )
          ? [h.DataAttribute('text-editor', '')]
          : []),
        ...(column.id === 'select'
          ? [
              h.DataAttribute(
                'check-revealed',
                String(row.getIsSelected() || row.getIsSomeSelected()),
              ),
            ]
          : []),
      ],
      children: contents,
    },
    h,
  );
}
export function table<T>(model: Model, props: Props<T>, h: HtmlBuilder<Message>): Html {
  const instance = engine(
      props,
      props.resizeColumns
        ? model.table
        : {
            ...model.table,
            columnSizing: { ...model.table.columnSizing, ...model.fittedWidths },
          },
    ),
    columns = drawnColumns(instance);
  const allRows = displayedRows(instance, model.heldOrder);
  const rows = admittedRows(allRows, model.mountedRows);
  const carried = new Set(carriedRows(model, rows).map((row) => row.id));
  const dragIndices = new Map(
    rows.filter((row) => row.depth === 0).map((row, index) => [row.id, index]),
  );
  const heldHead = columns.findIndex((column) => model.menus[`header-${column.id}`]?.isOpen);
  const markers = markerColumns(columns, props);
  const rest = restColumn(instance, !!props.resizeColumns);
  const expanderId = instance.getCanSomeRowsExpand()
    ? columns.find((column) => !utilityColumns.has(column.id))?.id
    : undefined;
  const scroll = ScrollArea.decoration<Message>(
    {
      orientation: props.fill ? 'both' : 'horizontal',
      radius: props.radius,
      viewportFocusable: false,
      className: dt.frameClasses(!!props.fill),
      viewportClassName: scrollClasses(
        !!props.fill,
        columns.some((column) => !!column.getIsPinned()),
      ),
    },
    h,
  );
  const interactive =
    props.rowClickable ||
    props.editable ||
    props.reorderRows ||
    props.rowActions?.length ||
    columns.some((c) => c.id === 'select') ||
    !!props.getSubRows;
  const body = props.loading
    ? Array.from({ length: props.loadingRows ?? instance.getState().pagination.pageSize }, (_, i) =>
        Table.row<Message>(
          {
            children: columns.map((column, j) =>
              Table.cell<Message>(
                {
                  className: pinClass(column),
                  attributes: cellAttributes(model, column, h, props.size, rest),
                  children: [
                    h.span(
                      [
                        h.DataAttribute('slot', 'data-table-skeleton-slot'),
                        h.Class(dt.skeletonSlot),
                      ],
                      [
                        h.span(
                          [
                            h.DataAttribute('slot', 'data-table-skeleton'),
                            h.Class(dt.skeleton),
                            h.AriaHidden(true),
                            h.Style({ width: `${[72, 56, 88, 64, 48, 80, 60][(i + j) % 7]}%` }),
                          ],
                          [],
                        ),
                      ],
                    ),
                  ],
                },
                h,
              ),
            ),
          },
          h,
        ),
      )
    : rows.length
      ? rows.map((row, index) =>
          Table.row<Message>(
            {
              index,
              attributes: [
                h.Key(row.id),
                h.Id(`${model.id}-row-${encodeURIComponent(row.id)}`),
                h.DataAttribute('row-id', row.id),
                h.DataAttribute('expandable', String(row.getCanExpand())),
                h.DataAttribute('expanded', String(row.getIsExpanded())),
                ...(row.parentId ? [h.DataAttribute('parent-id', row.parentId)] : []),
                h.DataAttribute('depth', String(row.depth)),
                h.DataAttribute('subrows-continue', String((rows[index + 1]?.depth ?? 0) > 0)),
                h.DataAttribute('selected', String(row.getIsSelected())),
                ...(carried.has(row.id) ? [h.DataAttribute('row-carried', '')] : []),
                ...(model.context?.rowId === row.id && ContextMenu.isOpen(model.contextMenu)
                  ? [h.DataAttribute('context-open', '')]
                  : []),
                h.DataAttribute(
                  'selectable',
                  String(row.getCanSelect() && columns.some((c) => c.id === 'select')),
                ),
                h.Attribute('aria-selected', String(row.getIsSelected())),
                ...(interactive ? [h.Tabindex(index === 0 ? 0 : -1)] : []),
              ],
              children: columns.map((column) =>
                bodyCell(
                  model,
                  props,
                  row,
                  column,
                  dragIndices.get(row.id) ?? -1,
                  { columnId: expanderId, continues: (rows[index + 1]?.depth ?? 0) > 0 },
                  h,
                  rest,
                  index === 0,
                ),
              ),
            },
            h,
          ),
        )
      : [
          Table.empty<Message>(
            {
              columns: Math.max(1, columns.length),
              title: props.empty?.title ?? 'No results',
              description:
                props.empty?.description ??
                (model.table.columnFilters.length ? 'Remove a filter to see more.' : undefined),
              rows: Math.max(
                1,
                Math.min(instance.getState().pagination.pageSize, props.data.length),
              ),
              action:
                props.empty?.action ??
                (model.table.columnFilters.length
                  ? Button.view<Message>(
                      {
                        children: [
                          model.table.columnFilters.length === 1 ? 'Clear filter' : 'Clear filters',
                        ],
                        onClick: Message.FiltersCleared(),
                        variant: 'secondary',
                        size: props.size,
                        radius: props.radius,
                      },
                      h,
                    )
                  : undefined),
            },
            h,
          ),
        ];
  // A native row group supplies the SDK with the root's full physical height,
  // including its expanded descendants, without adding a collision owner.
  const groups: { id: string; children: Html[] }[] = [];
  if (!props.loading)
    rows.forEach((row, index) => {
      if (!groups.length || row.depth === 0) groups.push({ id: row.id, children: [] });
      groups[groups.length - 1]!.children.push(body[index]!);
    });
  const bodies = groups.length
    ? groups.map((group) =>
        Table.body<Message>(
          {
            attributes: [
              h.Key(group.id),
              h.DataAttribute('row-group', group.id),
              ...(props.reorderRows && model.columnDrag.dragState._tag === 'Idle'
                ? DragAndDrop.sortable(`${model.id}-row-${encodeURIComponent(group.id)}`)
                : []),
            ],
            children: group.children,
          },
          h,
        ),
      )
    : [Table.body<Message>({ children: body }, h)];
  const surface = Table.view<Message>(
    {
      size: props.size,
      radius: props.radius,
      snapKey: JSON.stringify(model.table.expanded),
      heldHeadIndex: props.fill || heldHead < 0 ? null : heldHead,
      hideHeadHighlight: DragAndDrop.isDragging(model.columnDrag),
      hoverMarkers: hoverMarkers(rows, columns, props, h),
      selectionMirrors: Frozen.frozenMirrorIds(model.id),
      onHighlightFrame: Frozen.highlightFrame,
      selectedIndices: props.loading
        ? []
        : rows.flatMap((row, index) =>
            row.getIsSelected() && !carried.has(row.id) ? [index] : [],
          ),
      hover:
        model.columnDrag.dragState._tag === 'Dragging' ? false : (props.rowHover ?? !!interactive),
      className: dt.element,
      attributes: [
        h.AriaLabel(props.label),
        h.Style({
          minWidth: `${instance.getTotalSize() - (props.size === 'compact' && columns.some((column) => column.id === 'actions') ? 4 : 0)}px`,
        }),
        h.Attribute('aria-busy', String(!!props.loading)),
        // Native table cells/table participate in hit-testing; row groups and
        // rows do not. Keep one active SDK container with only its sortables.
        ...(props.reorderRows || props.reorderColumns
          ? DragAndDrop.droppable(
              model.columnDrag.dragState._tag !== 'Idle' || !props.reorderRows
                ? model.columnDrag.id
                : model.rowDrag.id,
            ).filter((attribute) => attribute._tag !== 'Role')
          : []),
      ],
      wrapperAttributes: [
        ...scroll.viewportAttributes,
        h.DataAttribute('hold-row-highlight', String(model.rowDrag.dragState._tag === 'Dragging')),
        h.DataAttribute('frozen-id', model.id),
        h.DataAttribute(
          'selection-column',
          String(columns.some((column) => column.id === 'select')),
        ),
        h.DataAttribute('row-reorder', String(markers.reorder)),
        h.DataAttribute('fast-selection', String(!!model.selectDrag?.moving)),
        h.DataAttribute('carried-check', String(markers.boxLeft >= 0 && props.rowHover !== false)),
      ],
      children: [header(model, props, instance, h), ...bodies],
    },
    h,
  );
  return h.div(scroll.attributes, [
    surface,
    h.div(
      [
        h.DataAttribute('slot', 'data-table-frozen'),
        h.Class('contents'),
        h.AriaHidden(true),
        h.Inert(true),
        h.OnMount(Frozen.Mounted()),
      ],
      [],
    ),
    ...scroll.tracks,
  ]);
}
export const create = <T>() => ({
  view: Submodel.defineView<Model, Message, Props<T>>((model, props, h) => {
    const original = engine(props, model.table);
    const instance = props.resizeColumns
      ? original
      : engine(props, {
          ...model.table,
          columnSizing: { ...model.table.columnSizing, ...model.fittedWidths },
        });
    const allRows = displayedRows(instance, model.heldOrder);
    const rows = admittedRows(allRows, model.mountedRows);
    const admission = admissionIds(allRows, rows, model.mountedRows, !!props.loading);
    const surface = Surface.withMessage(h);
    return surface(
      [
        surface.FfDataTableExpansion(JSON.stringify(model.table.expanded)),
        h.DataAttribute('ff-table', ''),
        ...(admission ? [h.DataAttribute('row-admission', admission)] : []),
        h.DataAttribute('loading', String(!!props.loading)),
        h.Class(`${dt.root} ${props.className ?? ''}`),
        h.Id(model.id),
        h.DataAttribute('generation', String(model.generation)),
        h.DataAttribute(
          'column-sizing',
          JSON.stringify(
            sizingConfig(
              original,
              props,
              model.generation,
              model.sizingFromSkeleton,
              model.columnLines,
            ),
          ),
        ),
        h.OnMount(Mounted()),
        h.DataAttribute('row-clickable', String(!!props.rowClickable)),
        h.DataAttribute('row-actions', String(!!props.rowActions?.length)),
        h.DataAttribute('reorder-columns', String(!!props.reorderColumns)),
        h.DataAttribute('selected-count', String(instance.getSelectedRowModel().flatRows.length)),
        h.DataAttribute('size', props.size ?? 'default'),
        h.DataAttribute('radius', props.radius ?? 'rounded'),
        h.DataAttribute('fill', String(!!props.fill)),
        h.DataAttribute(
          'align',
          props.cellAlign === 'auto' || !props.cellAlign
            ? instance
                .getVisibleLeafColumns()
                .some((c) => (model.columnLines[c.id] ?? metaOf(c).lines ?? 1) !== 1)
              ? 'top'
              : 'center'
            : props.cellAlign,
        ),
        h.OnUnmount(Message.Unmounted()),
      ],
      [
        h.style([], [PIN_CSS]),
        props.renderToolbar
          ? props.renderToolbar()
          : props.title || props.filters || props.viewOptions || props.search
            ? h.div(
                [h.DataAttribute('slot', 'data-table-toolbar'), h.Class(dt.toolbar)],
                [
                  props.title ? Parts.title(props, instance, h) : null,
                  h.span([h.Class('ml-auto')], []),
                  h.div(
                    [h.DataAttribute('slot', 'data-table-tools'), h.Class(dt.tools)],
                    [
                      props.filters ? Parts.filters(model, props, instance, h) : null,
                      props.viewOptions ? Parts.viewOptions(model, props, instance, h) : null,
                      props.search ? Parts.search(model, props, h) : null,
                    ],
                  ),
                ],
              )
            : null,
        props.renderViews?.() ?? null,
        props.filters ? Parts.filterChips(model, props, instance, h) : null,
        table(model, props, h),
        props.pagination !== false ? Parts.pagination(model, props, instance, h) : null,
        props.selectionBar !== false ? Parts.selectionBar(model, props, instance, h) : null,
        ...ghosts(model, instance, h),
        model.context
          ? h.submodel({
              slotId: 'context-menu',
              model: model.contextMenu,
              view: ContextMenu.view,
              toParentMessage: (message) =>
                Message.ContextMenu({ generation: model.generation, message }),
              viewInputs: {
                label: 'Row actions',
                items: props.rowActions ?? [],
                size: props.size,
                radius: props.radius,
                triggers: [],
                menuWidth: 224,
              },
            })
          : null,
        model.actions.dialog.isOpen || model.actions.dialog.animation.transitionState !== 'Idle'
          ? h.submodel({
              slotId: 'selection-actions',
              model: model.actions,
              view: Actions.view,
              toParentMessage: (message) => Message.Actions({ message }),
              viewInputs: {
                title: 'Selection actions',
                items: props.selectionActions ?? [],
                placeholder: `Act on ${instance.getSelectedRowModel().flatRows.length} rows…`,
                size: props.size,
                radius: props.radius,
                icons: props.icons,
                footer: true,
              },
            })
          : null,
        model.confirmation.isOpen || model.confirmation.animation.transitionState !== 'Idle'
          ? h.submodel({
              slotId: 'confirm-move',
              model: model.confirmation,
              view: Dialog.view,
              toParentMessage: (message) => Message.ConfirmDialog({ message }),
              viewInputs: {
                title: 'Remove sorting to reorder rows?',
                description: 'The sort decides the row order. Remove it to keep your new order.',
                hideTrigger: true,
                size: props.size,
                radius: props.radius,
                icons: props.icons,
                renderFooter: () =>
                  h.div(
                    [h.Class('flex justify-end gap-2')],
                    [
                      Button.view<Message>(
                        {
                          children: ['Cancel'],
                          onClick: Message.MoveCancelled(),
                          variant: 'ghost',
                          size: props.size,
                          radius: props.radius,
                        },
                        h,
                      ),
                      Button.view<Message>(
                        {
                          children: ['Remove sorting and move'],
                          onClick: Message.MoveConfirmed(),
                          size: props.size,
                          radius: props.radius,
                        },
                        h,
                      ),
                    ],
                  ),
              },
            })
          : null,
      ],
    );
  }),
});

export * as History from '../../shared/data-table/history';

export { ViewState, captureView, restoreView } from '../../shared/data-table/views';
