import { Component, Mount, type View } from '@effect/ui';
import { Effect, Schema, Stream } from 'effect';
import type { Html } from '@effect/ui/html';
import { Dropdown, type AreaElement, type DropdownOptions, type TreeItem } from '../dropdown';
import { rootClass } from '../../shared/context-menu/classes';

export interface ContextMenuOptions<Msg> extends Omit<
  DropdownOptions<Msg>,
  'contextArea' | 'trigger' | 'props' | 'childrenOf'
> {
  readonly id: string;
  readonly props: Omit<DropdownOptions<Msg>['props'], 'items'>;
  /** The rows; rows with children open submenus. */
  readonly items: readonly TreeItem[];
  /** Excluded targets keep the native context menu. */
  readonly filter?: ContextFilter;
  /** Draws the area that opens the menu; a labelled box when left out. */
  readonly area?: (element: AreaElement<Msg>) => View.Content<Msg>;
}

export type ContextFilter = (target: Element, triggerId: string) => boolean;

export const FilterContextTarget = Mount.make(
  'FilterContextTarget',
  {
    args: {
      filter: Schema.optionalKey(
        Schema.declare((value): value is ContextFilter => typeof value === 'function'),
      ),
    },
  },
  (area: HTMLElement, args, changes) => {
    let filter = args.filter;
    const editable = 'input,textarea,select,[contenteditable]:not([contenteditable=false])';
    const guard = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest('[data-context-menu-root]') !== area)
        return;
      if (
        event instanceof KeyboardEvent &&
        event.key !== 'ContextMenu' &&
        !(event.shiftKey && event.key === 'F10')
      )
        return;
      if (
        event instanceof PointerEvent &&
        event.type === 'pointerdown' &&
        event.pointerType !== 'touch'
      )
        return;
      const trigger = target.closest('[data-context-menu-trigger]');
      if (trigger && (target.closest(editable) || filter?.(target, trigger.id) === false)) {
        // The kit normally prevents the native menu. Stop delivery to its
        // context trigger while leaving the default browser action intact.
        event.stopImmediatePropagation();
      }
    };
    const events = ['contextmenu', 'keydown', 'pointerdown'];
    // Effect UI delegates events from the app root's capture phase.
    const listenerTarget = area.ownerDocument.defaultView;
    return Effect.acquireRelease(
      Effect.sync(() => {
        for (const name of events) listenerTarget?.addEventListener(name, guard, true);
      }),
      () =>
        Effect.sync(() => {
          for (const name of events) listenerTarget?.removeEventListener(name, guard, true);
        }),
    ).pipe(
      Effect.andThen(
        Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            filter = next.filter;
          }),
        ),
      ),
      Effect.andThen(Effect.never),
      Effect.as(Component.noop),
    );
  },
);

const strip = ({ children: _children, ...item }: TreeItem) => item;

/** A Fluid menu that opens at the pointer on a right click or long press. */
export function ContextMenu<Msg>(h: Html.H<Msg>, options: ContextMenuOptions<Msg>) {
  const { props } = options;
  return h.div
    .id(options.id)
    .class(rootClass)
    .attrs({ 'data-context-menu-root': '', 'data-context-disabled': String(!!props.disabled) })
    .onMount(FilterContextTarget(options.filter ? { filter: options.filter } : {}))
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
            'data-slot': 'context-menu-trigger',
            'data-context-menu-trigger': `${options.id}-trigger`,
            'data-context-disabled': String(!!props.disabled),
          });
          return options.area ? options.area(area) : area.children(props.label);
        },
      }),
    );
}
