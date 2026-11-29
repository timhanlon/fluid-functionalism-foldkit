import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Dropdown, type AreaElement, type DropdownOptions, type TreeItem } from '../dropdown';
import '../../shared/context-menu/styles.css';

export interface ContextMenuOptions<Msg> extends Omit<
  DropdownOptions<Msg>,
  'contextArea' | 'trigger' | 'props' | 'childrenOf'
> {
  readonly id: string;
  readonly props: Omit<DropdownOptions<Msg>['props'], 'items'>;
  /** The rows; rows with children open submenus. */
  readonly items: readonly TreeItem[];
  /** Draws the area that opens the menu; a labelled box when left out. */
  readonly area?: (element: AreaElement<Msg>) => View.Content<Msg>;
}

const strip = ({ children: _children, ...item }: TreeItem) => item;

/** A Fluid menu that opens at the pointer on a right click or long press. */
export function ContextMenu<Msg>(h: Html.H<Msg>, options: ContextMenuOptions<Msg>) {
  const { props } = options;
  return h.div
    .id(options.id)
    .class('ff-context-menu')
    .attrs({ 'data-context-menu-root': '', 'data-context-disabled': String(!!props.disabled) })
    .children(
      Dropdown(h, {
        ...options,
        key: options.key ?? options.id,
        rootClassName: options.rootClassName ?? 'contents',
        props: { ...props, items: options.items.map(strip), anchorGap: props.anchorGap ?? 2 },
        childrenOf: (item) =>
          options.items.find((candidate: TreeItem) => candidate.value === item.value)?.children,
        contextArea: (element) => {
          const area = element.id(`${options.id}-trigger`).attrs({
            'data-context-menu-trigger': `${options.id}-trigger`,
            'data-context-disabled': String(!!props.disabled),
          });
          return options.area ? options.area(area) : area.children(props.label);
        },
      }),
    );
}
