import { actionsButtonId } from '../../shared/data-table/actions-focus';
import * as dt from '../../shared/data-table/classes';
import * as dStyle from '../../shared/dropdown/classes';
// The Effect UI DataTable's toolbar, pagination and selection bar, drawn as
// the Foldkit parts.ts draws them.
import type { Html } from '@effect/ui/html';
import type { Table as Engine } from '@tanstack/table-core';
import { Button, ButtonContent, buttonClass, buttonAttributes } from '../button';
import { Dropdown, type DropdownItem } from '../dropdown';
import { Icon } from '../icons';
import type { IconName } from '../../shared/icons/data';
import { Input } from '../input';
import { KeyCaps } from '../key-cap';
import { Select } from '../select';
import { Tooltip } from '../tooltip';
import { domMount } from '../dom-mount';
import { mountSelectionPortal } from '../../shared/data-table/context-runtime';
import { metaOf, utilityColumns } from '../../shared/data-table/engine';
import { emptyFilter, filterOf } from '../../shared/data-table/filters';
import {
  action,
  DataTableMessage as M,
  type DataTableModel,
  type EffectProps,
} from './effect-model';

type Msg = typeof M.Type;
type H = Html.H<Msg>;

const iconSize = <T>(props: EffectProps<T>) =>
  props.size === 'compact' ? ('icon-compact' as const) : ('icon' as const);

/** A menu whose rows carry table actions; picking one applies it. Its open
 * state is reported under `key`. */
export function ActionMenu<T>(
  h: H,
  model: DataTableModel,
  props: EffectProps<T>,
  key: string,
  options: {
    readonly label: string;
    readonly items: readonly DropdownItem[];
    readonly icon?: IconName;
    readonly trigger?: Parameters<typeof Dropdown<Msg>>[1]['trigger'];
    readonly chevron?: boolean;
    readonly placement?: string;
    readonly selection?: NonNullable<Parameters<typeof Dropdown<Msg>>[1]['props']['selection']>;
    readonly popupClassName?: string;
    readonly popupAttributes?: Readonly<Record<string, string>>;
    readonly itemLeading?: Parameters<typeof Dropdown<Msg>>[1]['itemLeading'];
  },
) {
  // The Foldkit update treats these menus as multi-selects: a pick keeps
  // them open.
  const keepOpen = key === 'columns' || key.startsWith('filter-options-');
  return Dropdown(h, {
    key: `menu-${key}`,
    props: {
      label: options.label,
      items: options.items,
      size: props.size,
      radius: props.radius,
      placement: options.placement,
      keepOpen,
      ...(options.selection ? { selection: options.selection } : {}),
    },
    onPick: (value) => M.PickedMenuAction({ value }),
    onOpened: () => M.OpenedPopup({ key: `menu-${key}` }),
    onClosed: () => M.ClosedPopup({ key: `menu-${key}` }),
    chevron: options.chevron,
    icon: options.icon ? Icon<Msg>(options.icon, props.icons) : undefined,
    icons: props.icons,
    trigger: options.trigger,
    popupClassName: options.popupClassName,
    popupAttributes: options.popupAttributes,
    itemLeading: options.itemLeading,
  });
}

/** A ghost icon button as a menu's trigger, its content wrapped as the
 * Foldkit Dropdown wraps a custom trigger's. */
export const iconTrigger =
  <T>(h: H, label: string, glyph: IconName, props: EffectProps<T>, size = iconSize(props)) =>
  (
    element: Parameters<NonNullable<Parameters<typeof Dropdown<Msg>>[1]['trigger']>>[0],
    open: boolean,
  ) => {
    const button = {
      active: open,
      label,
      children: Icon<Msg>(glyph, props.icons),
      variant: 'ghost' as const,
      size,
      radius: props.radius,
    };
    // The Foldkit decoration has no tabindex; the trigger is a native button.
    const { tabindex: _tabindex, ...attrs } = buttonAttributes(button);
    return element
      .class(buttonClass(button))
      .attrs(attrs)
      .children(
        h.span
          .attr('data-dropdown-trigger-content', '')
          .class(dStyle.triggerContent)
          .children(...ButtonContent(h, button)),
      );
  };

export function SearchPart<T>(h: H, model: DataTableModel, props: EffectProps<T>) {
  const filter = model.table.globalFilter as string | { readonly query?: string } | undefined;
  const query = typeof filter === 'string' ? filter : (filter?.query ?? '');
  const label = props.searchPlaceholder?.replace(/…$/, '') ?? 'Search table';
  if (props.searchCollapsible !== false && !model.searchOpen && !query)
    return Button(h, {
      label,
      children: Icon<Msg>('search', props.icons),
      onPress: M.ClickedSearch(),
      variant: 'ghost',
      size: iconSize(props),
      radius: props.radius,
    });
  return h.div
    .attr('data-slot', 'data-table-search')
    .class(dt.search)
    .children(
      Icon<Msg>('search', props.icons, { className: dt.searchIcon }),
      Input(h, {
        id: `${model.id}-g${model.generation}-search`,
        value: query,
        onInput: (query) => M.UpdatedSearch({ query }),
        ariaLabel: label,
        placeholder: props.searchPlaceholder ?? 'Search…',
        size: props.size,
        radius: props.radius,
        type: 'search',
        element: h.input.on('blur', M.BlurredSearch()),
      }),
    );
}

export function TitlePart<T>(h: H, props: EffectProps<T>, table: Engine<T>) {
  const columns = new Set(table.getVisibleLeafColumns().map((column) => column.id));
  const gutter = columns.has('drag')
    ? columns.has('select')
      ? 'both'
      : 'drag'
    : columns.has('select')
      ? 'select'
      : 'none';
  const text = props.title ?? props.label;
  // Each level chained on its own: methods on a union of builders type the
  // element's requirements loosely.
  if (props.titleAs === 'h1')
    return h.h1
      .attr('data-slot', 'data-table-title')
      .class(dt.title)
      .attr('data-leading', gutter)
      .children(text);
  if (props.titleAs === 'h3')
    return h.h3
      .attr('data-slot', 'data-table-title')
      .class(dt.title)
      .attr('data-leading', gutter)
      .children(text);
  return h.h2
    .attr('data-slot', 'data-table-title')
    .class(dt.title)
    .attr('data-leading', gutter)
    .children(text);
}

const columnLabel = <T>(column: ReturnType<Engine<T>['getAllLeafColumns']>[number]) =>
  metaOf(column).label ?? String(column.columnDef.header ?? column.id);

export function ViewOptionsPart<T>(
  h: H,
  model: DataTableModel,
  props: EffectProps<T>,
  table: Engine<T>,
) {
  const items = table
    .getAllLeafColumns()
    .filter((column) => !utilityColumns.has(column.id))
    .flatMap((column) => {
      const label = columnLabel(column);
      return [
        {
          value: action({ _tag: 'ColumnShownToggled', columnId: column.id }),
          label: `${column.getIsVisible() ? 'Hide' : 'Show'} ${label}`,
        },
        {
          value: action({ _tag: 'ColumnWrapToggled', columnId: column.id }),
          label: `Wrap ${label}`,
        },
      ];
    });
  return ActionMenu(h, model, props, 'columns', {
    label: 'Columns',
    items,
    icon: 'sliders-horizontal',
    trigger: iconTrigger(h, 'Columns', 'sliders-horizontal', props),
  });
}

/** Filter rows for every filterable column. */
export const filterItems = <T>(table: Engine<T>) =>
  table.getAllLeafColumns().flatMap((column) => {
    const kind = filterOf(table, column);
    return kind
      ? [
          {
            value: action({
              _tag: 'FilterChanged',
              columnId: column.id,
              value: column.getFilterValue() ?? emptyFilter(kind),
            }),
            label: columnLabel(column),
          },
        ]
      : [];
  });

export function FiltersPart<T>(
  h: H,
  model: DataTableModel,
  props: EffectProps<T>,
  table: Engine<T>,
) {
  if (model.table.columnFilters.length)
    return Button(h, {
      label: 'Filters',
      children: Icon<Msg>('filter', props.icons),
      onPress: M.ClickedFilters(),
      active: !model.filtersHidden,
      variant: 'ghost',
      size: iconSize(props),
      radius: props.radius,
    });
  return ActionMenu(h, model, props, 'filters', {
    label: 'Filter',
    items: filterItems(table),
    icon: 'filter',
    trigger: iconTrigger(h, 'Filter', 'filter', props),
  });
}

export function PaginationPart<T>(
  h: H,
  model: DataTableModel,
  props: EffectProps<T>,
  table: Engine<T>,
) {
  const total = table.getRowCount();
  const selected = table
    .getFilteredSelectedRowModel()
    .flatRows.filter((row) => !row.subRows.length).length;
  const pageCount = Math.max(1, table.getPageCount()),
    page = Math.min(table.getState().pagination.pageIndex + 1, pageCount),
    pageSize = table.getState().pagination.pageSize;
  const sizes = props.pageSizes ?? [10, 20, 50];
  const count = selected
    ? `${selected} of ${total} ${total === 1 ? 'row' : 'rows'} selected`
    : pageCount > 1
      ? `${Math.max(0, Math.min(pageSize, total - (page - 1) * pageSize))} / ${total} rows`
      : `${total} ${total === 1 ? 'row' : 'rows'}`;
  return h.div
    .attr('data-slot', 'data-table-pagination')
    .class(dt.pagination)
    .children(
      h.span.attr('aria-live', 'polite').children(count),
      h.div.children(
        sizes.length
          ? h.span
              .attr('data-slot', 'data-table-page-size')
              .class(dt.pageSize)
              .children(
                'Rows per page',
                Select(h, {
                  key: 'select-page-size',
                  props: {
                    label: 'Rows per page',
                    value: String(pageSize),
                    items: [...new Set([...sizes, pageSize])]
                      .sort((a, b) => a - b)
                      .map((n) => ({ value: String(n), label: String(n) })),
                    variant: 'borderless',
                    size: props.size,
                    radius: props.radius,
                  },
                  onPick: (size) => M.PickedPageSize({ size }),
                }),
              )
          : null,
        h.span
          .attr('data-slot', 'data-table-page-navigation')
          .class(dt.pageNavigation)
          .children(
            h.span.children(`Page ${page} of ${pageCount}`),
            Button(h, {
              label: 'Previous page',
              children: Icon<Msg>('arrow-left', props.icons),
              disabled: !table.getCanPreviousPage(),
              onPress: M.ClickedPage({ page: page - 2 }),
              variant: 'ghost',
              size: iconSize(props),
              radius: props.radius,
            }),
            Button(h, {
              label: 'Next page',
              children: Icon<Msg>('arrow-right', props.icons),
              disabled: !table.getCanNextPage(),
              onPress: M.ClickedPage({ page }),
              variant: 'ghost',
              size: iconSize(props),
              radius: props.radius,
            }),
          ),
      ),
    );
}

/** Moves the bar under the table's frame, as the Foldkit SelectionPortal. */
const PortalSelectionBar = domMount('PortalSelectionBar', (element: HTMLElement) =>
  mountSelectionPortal(element, element.dataset.rootId ?? '', 'top-layer'),
);

export function SelectionBarPart<T>(
  h: H,
  model: DataTableModel,
  props: EffectProps<T>,
  table: Engine<T>,
) {
  const selected = table.getSelectedRowModel().flatRows.filter((row) => !row.subRows.length).length;
  const digits = String(selected);
  if (!selected) return null;
  return h.div
    .key('selection-bar')
    .attr('data-slot', 'data-table-selection')
    .class(dt.selection)
    .attrs({
      'data-size': props.size ?? 'default',
      'data-radius': props.radius ?? 'rounded',
      'data-root-id': model.id,
      popover: 'manual',
      role: 'toolbar',
      'aria-label': 'Selection actions',
    })
    .on(
      'keydown',
      ({ key, meta, ctrl }) =>
        key === 'Escape' || ((meta || ctrl) && key.toLowerCase() === 'k')
          ? M.PressedSelectionKey({ key, command: meta || ctrl })
          : undefined,
      { preventDefault: true },
    )
    .onMount(PortalSelectionBar({}))
    .children(
      h.span
        .class('tabular-nums text-foreground')
        .attr('aria-live', 'polite')
        .children(
          h.span.class('sr-only').children(`${selected} selected`),
          h.span.attr('aria-hidden', 'true').children(
            h.span
              .attr('data-slot', 'data-table-selection-count')
              .class(dt.selectionCount)
              .attr('data-count', digits)
              .children(
                h.span
                  .attr('data-slot', 'data-table-selection-digits')
                  .class(dt.selectionDigits)
                  .children(
                    ...[...digits].map((digit, index) =>
                      h.span.key(String(digits.length - index)).children(digit),
                    ),
                  ),
              ),
            ' selected',
          ),
        ),
      props.selectionActions?.length
        ? Button(h, {
            element: h.button
              .attr('id', actionsButtonId(model.id))
              .attr('aria-keyshortcuts', 'Meta+k Control+k')
              // Pressed from the keyboard: the menu hands focus back here.
              .on(
                'keydown',
                ({ key }) =>
                  key === 'Enter' || key === ' ' ? M.KeyedSelectionActions() : undefined,
                { preventDefault: true },
              ),
            children: ['Actions', KeyCaps(h, { keys: ['⌘', 'K'], className: dt.actionShortcut })],
            className: props.size === 'compact' ? 'ml-1 pr-2' : 'ml-1 pr-3',
            onPress: M.ClickedSelectionActions(),
            variant: 'ghost',
            size: props.size,
            radius: props.radius,
            // After the Fluid button's own attributes, which clear it.
          }).attr('data-trailing', '')
        : null,
      Tooltip(h, {
        key: 'selection-clear-tooltip',
        props: {
          content: 'Clear selection',
          portal: false,
          shortcut: ['Esc'],
          radius: props.radius,
        },
        trigger: (element) =>
          Button(h, {
            element: element.attr('aria-keyshortcuts', 'Escape'),
            label: 'Clear selection',
            children: Icon<Msg>('x', props.icons),
            onPress: M.ClickedClearSelection(),
            variant: 'ghost',
            size: iconSize(props),
            radius: props.radius,
          }),
      }),
    );
}
