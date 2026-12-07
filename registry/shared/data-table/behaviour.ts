// The DataTable's native event and geometry work, shared by the Foldkit and
// the Effect UI ports. It proposes plain events, shaped as the Foldkit
// DataTable messages; each port's reducer stays the owner of table state.
import { animate, type AnimationPlaybackControls } from 'motion';
import { spring } from '../motion';
import { mountExpansion } from './expansion-runtime';
import { mountSortArrows } from './sort-arrows';
import { mountLoadingSwap } from './loading-swap';
import { mountAdmission } from './row-admission';
import { mountColumnSizing } from './sizing-runtime';
import { startSelectDrag, type SelectDragEvent } from './select-drag';
import { mountCellText } from './cell-text';
import { markActionsClicks } from './actions-focus';
import { RESIZE_STEP } from './transitions';

/** A drag cancelled by the browser (the handle's pointercancel). */
export interface CancelledDragEvent {
  readonly generation?: number;
  readonly message: { readonly _tag: 'CancelledDrag' };
}
export type TableEvent =
  | { readonly _tag: 'RowsAdmitted'; readonly ids: string[] }
  | { readonly _tag: 'ColumnResized'; readonly columnId: string; readonly width: number }
  | {
      readonly _tag: 'ColumnsMeasured';
      readonly generation: number;
      readonly size?: 'default' | 'compact';
      readonly key: string;
      readonly widths: Record<string, number>;
    }
  | { readonly _tag: 'RowActivated'; readonly rowId: string }
  | {
      readonly _tag: 'RowSelected';
      readonly rowId: string;
      readonly selected: boolean;
      readonly range?: boolean;
    }
  | { readonly _tag: 'RowExpanded'; readonly rowId: string; readonly expanded?: boolean }
  | { readonly _tag: 'RowMoved'; readonly rowId: string; readonly direction: -1 | 1 }
  | ({ readonly _tag: 'RowDrag' } & CancelledDragEvent)
  | ({ readonly _tag: 'ColumnDrag' } & CancelledDragEvent)
  | {
      readonly _tag: 'ContextRequested';
      readonly rowId: string;
      readonly x: number;
      readonly y: number;
      readonly returnFocusId: string;
    }
  | { readonly _tag: 'EditStarted' }
  | { readonly _tag: 'EditEnded' }
  | { readonly _tag: 'Undo' }
  | { readonly _tag: 'Redo' }
  | { readonly _tag: 'ActionsOpened'; readonly keyed?: boolean }
  | { readonly _tag: 'SelectionCleared' }
  | { readonly _tag: 'ColumnMoved'; readonly columnId: string; readonly direction: -1 | 1 }
  | { readonly _tag: 'LinkEditStarted'; readonly rowId: string; readonly columnId: string }
  | SelectDragEvent;

type Fields<K extends TableEvent['_tag']> = Omit<Extract<TableEvent, { _tag: K }>, '_tag'>;
const event =
  <K extends TableEvent['_tag']>(_tag: K) =>
  (fields: Fields<K> = {} as Fields<K>) =>
    ({ _tag, ...fields }) as Extract<TableEvent, { _tag: K }>;
/** The events' constructors, named as the Foldkit messages. */
const Message = {
  ColumnResized: event('ColumnResized'),
  ColumnsMeasured: event('ColumnsMeasured'),
  RowActivated: event('RowActivated'),
  RowSelected: event('RowSelected'),
  RowExpanded: event('RowExpanded'),
  RowMoved: event('RowMoved'),
  RowDrag: event('RowDrag'),
  ColumnDrag: event('ColumnDrag'),
  ContextRequested: event('ContextRequested'),
  EditStarted: event('EditStarted'),
  EditEnded: event('EditEnded'),
  Undo: event('Undo'),
  Redo: event('Redo'),
  ActionsOpened: event('ActionsOpened'),
  SelectionCleared: event('SelectionCleared'),
  ColumnMoved: event('ColumnMoved'),
  LinkEditStarted: event('LinkEditStarted'),
};

export function mountTable(root: HTMLElement, send: (message: TableEvent) => void): () => void {
  const expansion = mountExpansion(root);
  const disposeLoadingSwap = mountLoadingSwap(root);
  const disposeAdmission = mountAdmission(root, (ids) => send({ _tag: 'RowsAdmitted', ids }));
  const disposeSizing = mountColumnSizing(root, (config, widths) =>
    send(
      Message.ColumnsMeasured({
        generation: config.generation,
        size: config.size,
        key: config.key,
        widths,
      }),
    ),
  );
  const disposeSortArrows = mountSortArrows(root);
  const disposeActionsClicks = markActionsClicks(root.ownerDocument);
  const disposeCellText = mountCellText(root);
  // A popup drawn in the table's DOM (the Effect UI kit keeps its popovers
  // beside their trigger) is not the table's: its clicks and keys are the
  // control's, as they are when the popup sits in the body.
  const owns = (element: Element) =>
    element.closest('[data-ff-table]') === root && !element.closest('[popover]');
  const control =
    'button,a,input,textarea,select,[role="combobox"],[role="checkbox"],[role="menuitem"],[contenteditable="true"]';
  let pressedControl = false;
  let headerClick: ReturnType<typeof setTimeout> | undefined;
  let resizing:
    | { id: string; origin: number; width: number; pointer: number; handle: HTMLElement }
    | undefined;
  const down = (event: PointerEvent) => {
    if (!(event.target instanceof Element) || !owns(event.target)) return;
    pressedControl = !!event.target.closest(control);
    // Press and drag down the boxes to select or clear a run of rows.
    const box = event.target.closest<HTMLElement>('td[data-column=select]');
    if (
      box &&
      !event.target.closest('[data-disabled],:disabled') &&
      startSelectDrag(event, box, send)
    )
      return;
    const drag = event.target.closest<HTMLElement>('[data-draggable-id]');
    const surface = drag?.closest<HTMLElement>('th,tr');
    if (surface) {
      const rect = surface.getBoundingClientRect();
      root.dataset.dragOffsetX = String(event.clientX - rect.left);
      root.dataset.dragOffsetY = String(event.clientY - rect.top);
      root.dataset.dragOriginY = String(event.clientY);
      root.dataset.dragOriginX = String(event.clientX);
    }
    const handle = event.target.closest<HTMLElement>('[data-resize-column]');
    if (!handle || event.button !== 0) return;
    const cell = handle.closest('th');
    if (!cell) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    handle.setAttribute('data-resizing', '');
    resizing = {
      id: handle.dataset.resizeColumn!,
      origin: event.clientX,
      width: cell.getBoundingClientRect().width,
      pointer: event.pointerId,
      handle,
    };
  };
  // While a column drags wider, its edge stays in view: past the box's
  // right edge (or under the frozen columns there) the table scrolls with
  // it, so the last column can grow. Checked each frame of the drag, after
  // the view has drawn the new width. A right-frozen column never scrolls.
  let follow = 0;
  const followEdge = () => {
    follow = 0;
    if (!resizing) return;
    const viewport = root.querySelector<HTMLElement>('[data-table-root]');
    const th = viewport?.querySelector<HTMLElement>(
      `thead th[data-column="${CSS.escape(resizing.id)}"]`,
    );
    if (viewport && th && th.dataset.pinned !== 'right') {
      let edge = viewport.getBoundingClientRect().right;
      for (const pinned of viewport.querySelectorAll<HTMLElement>('thead th[data-pinned="right"]'))
        edge = Math.min(edge, pinned.getBoundingClientRect().left);
      const over = th.getBoundingClientRect().right - edge;
      if (over > 0.5) viewport.scrollLeft += over;
    }
    follow = requestAnimationFrame(followEdge);
  };
  const move = (event: PointerEvent) => {
    if (!resizing || event.pointerId !== resizing.pointer) return;
    const width = resizing.width + event.clientX - resizing.origin;
    send(Message.ColumnResized({ columnId: resizing.id, width }));
    if (!follow) follow = requestAnimationFrame(followEdge);
  };
  const up = () => {
    cancelAnimationFrame(follow);
    follow = 0;
    if (resizing?.handle.hasPointerCapture(resizing.pointer))
      resizing.handle.releasePointerCapture(resizing.pointer);
    resizing?.handle.removeAttribute('data-resizing');
    resizing = undefined;
  };
  const cancelled = (event: PointerEvent) => {
    up();
    if (!(event.target instanceof Element) || !owns(event.target)) return;
    const surface = event.target.closest('[data-draggable-id]')?.closest('th,tr');
    if (!surface) return;
    const payload = {
      generation: Number(root.dataset.generation ?? 0),
      message: { _tag: 'CancelledDrag' as const },
    };
    // The browser cancels the original handle; the SDK owns the transition.
    send(surface.tagName === 'TH' ? Message.ColumnDrag(payload) : Message.RowDrag(payload));
  };
  const click = (event: MouseEvent) => {
    // Releasing outside a control can synthesize a click on its row ancestor.
    // The row never owned that press (including a cancelled handle drag).
    if (event.detail > 0 && pressedControl) {
      pressedControl = false;
      return;
    }
    if (!(event.target instanceof Element) || !owns(event.target) || event.target.closest(control))
      return;
    const head = event.target.closest('th[data-head-action]');
    if (head && !event.target.closest('[data-resize-column]')) {
      const trigger = head.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]');
      if (trigger) {
        trigger.focus({ preventScroll: true });
        const shiftKey = event.shiftKey;
        clearTimeout(headerClick);
        // Open through the primitive's native trigger after this click ends,
        // so the same click cannot dismiss the newly opened popup.
        headerClick = setTimeout(() => {
          headerClick = undefined;
          if (!root.contains(trigger)) return;
          // The Effect UI kit's menu trigger opens on a mouse press (a bare
          // click reads as a keyboard one); the Foldkit trigger on click.
          if (trigger.hasAttribute('data-menu-trigger')) {
            trigger.dispatchEvent(
              new MouseEvent('mousedown', { bubbles: true, button: 0, shiftKey }),
            );
            trigger.dispatchEvent(
              new MouseEvent('mouseup', { bubbles: true, button: 0, shiftKey }),
            );
          } else trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey }));
        }, 0);
      }
      return;
    }
    const link = event.target.closest<HTMLElement>('[data-link-editor]');
    if (link) {
      const [rowId, columnId] = JSON.parse(link.dataset.linkEditor!) as [string, string];
      send(Message.LinkEditStarted({ rowId, columnId }));
      return;
    }
    const row = event.target.closest<HTMLElement>('tr[data-row-id]');
    if (row && root.dataset.rowClickable === 'true')
      send(Message.RowActivated({ rowId: row.dataset.rowId! }));
    else if (row?.dataset.selectable === 'true')
      send(
        Message.RowSelected({
          rowId: row.dataset.rowId!,
          selected: row.dataset.selected !== 'true',
          range: event.shiftKey,
        }),
      );
  };
  const context = (event: MouseEvent | KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      !(event.target instanceof HTMLElement) ||
      !owns(event.target) ||
      event.target.closest('input,textarea,[contenteditable]') ||
      root.dataset.rowActions !== 'true'
    )
      return;
    const row = event.target.closest<HTMLElement>('tr[data-row-id]');
    if (!row) return;
    event.preventDefault();
    const rect = event.target.getBoundingClientRect();
    const active = document.activeElement;
    send(
      Message.ContextRequested({
        rowId: row.dataset.rowId!,
        x: event instanceof MouseEvent ? event.clientX : rect.left + 8,
        y: event instanceof MouseEvent ? event.clientY : rect.bottom,
        returnFocusId: active instanceof HTMLElement && active.id ? active.id : row.id,
      }),
    );
  };
  const headerKey = (event: KeyboardEvent) => {
    if (
      !event.altKey ||
      (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') ||
      !(event.target instanceof Element) ||
      !owns(event.target)
    )
      return;
    const header = event.target.closest<HTMLElement>('th[data-column]');
    if (!header || root.dataset.reorderColumns !== 'true') return;
    event.preventDefault();
    event.stopPropagation();
    send(
      Message.ColumnMoved({
        columnId: header.dataset.column!,
        direction: event.key === 'ArrowLeft' ? -1 : 1,
      }),
    );
  };
  // Whether a key other than Escape was pressed since the pointer last
  // pressed in the table: any key makes the browser ring what has focus.
  let keyedSincePointer = true;
  const pointerPressed = () => {
    keyedSincePointer = false;
  };
  const keyPressed = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') keyedSincePointer = true;
  };
  const key = (event: KeyboardEvent) => {
    if (!(event.target instanceof HTMLElement) || !owns(event.target)) return;
    // ← / → on a resize handle steps its column, from the width it is
    // drawn at (the column taking the rest is wider than its size).
    const handle = event.target.closest<HTMLElement>('[data-resize-column]');
    if (handle) {
      if (
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
        !event.altKey &&
        !event.metaKey &&
        !event.ctrlKey
      ) {
        event.preventDefault();
        const drawn = handle.closest('th')?.getBoundingClientRect().width ?? 0;
        const from = Math.max(Number(handle.getAttribute('aria-valuenow')) || 0, drawn);
        send(
          Message.ColumnResized({
            columnId: handle.dataset.resizeColumn!,
            width: from + (event.key === 'ArrowLeft' ? -RESIZE_STEP : RESIZE_STEP),
          }),
        );
      }
      return;
    }
    const link = event.target.closest<HTMLElement>('[data-link-editor]');
    if (event.key === 'F2' && link) {
      event.preventDefault();
      const [rowId, columnId] = JSON.parse(link.dataset.linkEditor!) as [string, string];
      send(Message.LinkEditStarted({ rowId, columnId }));
      return;
    }
    const inEditor = event.target.closest('input,textarea,[contenteditable="true"]');
    // Escape in the table (a row, a box, a header) clears the selection;
    // with nothing selected it stays the page's (closing what it has open).
    if (
      event.key === 'Escape' &&
      !inEditor &&
      !event.target.closest('select') &&
      // A row or column drag's Escape puts it back and nothing more.
      !root.querySelector('[data-hold-row-highlight="true"], th[data-dragged="true"]') &&
      !event.defaultPrevented &&
      event.target.closest('table') &&
      event.target.closest<HTMLElement>('[data-selection-column]')?.dataset.selectionColumn ===
        'true' &&
      Number(root.dataset.selectedCount) > 0
    ) {
      event.preventDefault();
      send(Message.SelectionCleared());
      // After a click (on Select all, say), focused again as the click left
      // it: the key would otherwise make the browser show the focus ring.
      if (!keyedSincePointer) {
        const target = event.target;
        target.blur();
        target.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      }
      return;
    }
    if (inEditor) {
      // An Escape the control already took (closing its list) stays its own.
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        event.target.blur();
      }
      return;
    }
    if ((event.metaKey || event.ctrlKey) && !event.altKey) {
      if (event.key.toLowerCase() === 'k' && Number(root.dataset.selectedCount) > 0) {
        event.preventDefault();
        event.stopPropagation();
        send(Message.ActionsOpened());
        return;
      }
      if (event.key.toLowerCase() === 'z') {
        event.preventDefault();
        send(event.shiftKey ? Message.Redo() : Message.Undo());
        return;
      }
      if (event.key.toLowerCase() === 'y') {
        event.preventDefault();
        send(Message.Redo());
        return;
      }
    }
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      context(event);
      return;
    }
    const current = event.target.closest<HTMLElement>('tr[data-row-id]');
    if (!current || event.target !== current) return;
    const surface = current.closest<HTMLElement>('[data-table-root]');
    if (
      event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      surface?.dataset.rowReorder === 'true' &&
      current.dataset.depth === '0' &&
      (event.key === 'ArrowUp' || event.key === 'ArrowDown')
    ) {
      event.preventDefault();
      send(
        Message.RowMoved({
          rowId: current.dataset.rowId!,
          direction: event.key === 'ArrowUp' ? -1 : 1,
        }),
      );
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const rows = [...root.querySelectorAll<HTMLElement>('tr[data-row-id]')].filter(owns);
    const focusRow = (target: HTMLElement | undefined) => {
      if (!target) return;
      event.preventDefault();
      rows.forEach((row) => {
        row.tabIndex = row === target ? 0 : -1;
      });
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    if (!event.shiftKey && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
      const expanded = current.dataset.expanded === 'true';
      if (event.key === 'ArrowRight') {
        if (current.dataset.expandable === 'true' && !expanded) {
          event.preventDefault();
          send(Message.RowExpanded({ rowId: current.dataset.rowId!, expanded: true }));
        } else if (
          expanded &&
          Number(rows[rows.indexOf(current) + 1]?.dataset.depth) > Number(current.dataset.depth)
        )
          focusRow(rows[rows.indexOf(current) + 1]);
      } else if (expanded) {
        event.preventDefault();
        send(Message.RowExpanded({ rowId: current.dataset.rowId!, expanded: false }));
      } else if (current.dataset.parentId)
        focusRow(rows.find((row) => row.dataset.rowId === current.dataset.parentId));
      return;
    }
    if (
      !event.repeat &&
      surface?.dataset.selectionColumn === 'true' &&
      (event.key.toLowerCase() === 'x' || event.key === 'Enter')
    ) {
      event.preventDefault();
      send(
        Message.RowSelected({
          rowId: current.dataset.rowId!,
          selected: current.dataset.selected !== 'true',
          range: event.shiftKey,
        }),
      );
      return;
    }
    if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      if (root.dataset.rowClickable === 'true') {
        event.preventDefault();
        send(Message.RowActivated({ rowId: current.dataset.rowId! }));
      } else if (event.key === ' ' && current.dataset.selectable === 'true') {
        event.preventDefault();
        send(
          Message.RowSelected({
            rowId: current.dataset.rowId!,
            selected: current.dataset.selected !== 'true',
            range: event.shiftKey,
          }),
        );
      } else if (current.dataset.expandable === 'true') {
        event.preventDefault();
        send(
          Message.RowExpanded({
            rowId: current.dataset.rowId!,
            expanded: current.dataset.expanded !== 'true',
          }),
        );
      }
      return;
    }
    const index = rows.indexOf(current);
    const target =
      event.key === 'ArrowDown'
        ? rows[Math.min(rows.length - 1, index + 1)]
        : event.key === 'ArrowUp'
          ? rows[Math.max(0, index - 1)]
          : event.key === 'Home'
            ? rows[0]
            : event.key === 'End'
              ? rows.at(-1)
              : undefined;
    if (target) {
      event.preventDefault();
      focusRow(target);
      if (event.shiftKey && target.dataset.selectable === 'true') {
        if (current.dataset.selected !== 'true')
          send(Message.RowSelected({ rowId: current.dataset.rowId!, selected: true }));
        send(Message.RowSelected({ rowId: target.dataset.rowId!, selected: true, range: true }));
      }
    }
  };
  const focus = (event: FocusEvent) => {
    if (
      event.target instanceof Element &&
      owns(event.target) &&
      event.target.closest(
        'tbody input,tbody textarea,tbody [role="combobox"],tbody button[aria-haspopup]',
      )
    )
      send(Message.EditStarted());
  };
  const blur = (event: FocusEvent) => {
    if (
      event.relatedTarget instanceof Element &&
      root.contains(event.relatedTarget) &&
      event.relatedTarget.closest(
        'tbody input,tbody textarea,tbody [role=combobox],tbody button[aria-haspopup]',
      )
    )
      return;
    // A Listbox/Calendar portal owns focus while open. Its close messages
    // release the edit hold in update; ordinary fields release it here.
    if (event.target instanceof Element && owns(event.target)) send(Message.EditEnded());
  };
  const positions = new Map<HTMLElement, { x: number; y: number }>();
  const animations = new Set<AnimationPlaybackControls>();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let layoutFrame = 0;
  const capture = (play = false) => {
    const items = [
      ...root.querySelectorAll<HTMLElement>('th[data-column],td[data-column],tr[data-row-id]'),
    ].filter((node) => !node.closest('[data-table-closing]'));
    const live = new Set(items);
    for (const node of positions.keys()) if (!live.has(node)) positions.delete(node);
    for (const node of items) {
      const old = positions.get(node),
        next = { x: node.offsetLeft, y: node.offsetTop };
      positions.set(node, next);
      if (
        play &&
        old &&
        !expansion.pending() &&
        !reduced.matches &&
        !resizing &&
        (old.x !== next.x || old.y !== next.y)
      ) {
        const animation = animate(
          node,
          { x: [old.x - next.x, 0], y: [old.y - next.y, 0] },
          spring.moderate,
        );
        animations.add(animation);
        void animation.finished.then(() => animations.delete(animation));
      }
    }
  };
  const layout = new MutationObserver(() => {
    if (!layoutFrame)
      layoutFrame = requestAnimationFrame(() => {
        layoutFrame = 0;
        capture(true);
      });
  });
  layout.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-lines'],
  });
  const scrolled = () => capture();
  window.addEventListener('scroll', scrolled, { capture: true, passive: true });
  capture();
  root.addEventListener('pointerdown', down);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', cancelled);
  root.addEventListener('click', click);
  root.addEventListener('contextmenu', context);
  root.addEventListener('keydown', key);
  root.addEventListener('pointerdown', pointerPressed, true);
  root.addEventListener('keydown', keyPressed, true);
  root.addEventListener('keydown', headerKey, true);
  root.addEventListener('focusin', focus);
  root.addEventListener('focusout', blur);
  return () => {
    expansion.dispose();
    disposeSortArrows();
    disposeActionsClicks();
    disposeCellText();
    disposeSizing();
    disposeAdmission();
    disposeLoadingSwap();
    clearTimeout(headerClick);
    up();
    cancelAnimationFrame(layoutFrame);
    layout.disconnect();
    animations.forEach((animation) => animation.stop());
    window.removeEventListener('scroll', scrolled, { capture: true });
    root.removeEventListener('pointerdown', down);
    root.removeEventListener('pointermove', move);
    root.removeEventListener('pointerup', up);
    root.removeEventListener('pointercancel', cancelled);
    root.removeEventListener('click', click);
    root.removeEventListener('contextmenu', context);
    root.removeEventListener('keydown', key);
    root.removeEventListener('pointerdown', pointerPressed, true);
    root.removeEventListener('keydown', keyPressed, true);
    root.removeEventListener('keydown', headerKey, true);
    root.removeEventListener('focusin', focus);
    root.removeEventListener('focusout', blur);
  };
}
