// Drag down the boxes to select (or clear) a run of rows: Fluid
// Functionalism @ 0a430b9 (2a747ab), registry/default/data-table.tsx
// startDragSelect. The native half: it reads the pointer, scrolls at the
// edges and proposes events; each port's reducer owns the selection.
import { Schema } from 'effect';
import type { Table } from '@tanstack/table-core';

export type SelectDragEvent =
  /** The pressed row flips at once: `selected` is the drag's direction. */
  | { readonly _tag: 'SelectDragStarted'; readonly rowId: string; readonly selected: boolean }
  /** The range from the pressed row to the row under the pointer, in order. */
  | { readonly _tag: 'SelectDragMoved'; readonly rowIds: readonly string[] }
  /** Released (`keep`), or cancelled by Escape, a cancelled pointer or a
   * lost window: the selection goes back to how it was before the press. */
  | { readonly _tag: 'SelectDragEnded'; readonly keep: boolean; readonly anchorId?: string };

/** What the reducer keeps while a drag is under way. */
export const SelectDrag = Schema.NullOr(
  Schema.Struct({
    selected: Schema.Boolean,
    snapshot: Schema.Record(Schema.String, Schema.Boolean),
    /** Past the press's own row: the selection fill follows on the fast
     * spring (upstream's Table `fastSelection`). */
    moving: Schema.Boolean,
  }),
);
export type SelectDrag = typeof SelectDrag.Type;

function selectRows<T>(
  table: Table<T>,
  snapshot: Readonly<Record<string, boolean>>,
  rowIds: readonly string[],
  selected: boolean,
): void {
  const next: Record<string, boolean> = { ...snapshot };
  const byId = table.getCoreRowModel().rowsById;
  for (const id of rowIds) {
    if (!byId[id]?.getCanSelect()) continue;
    if (selected) next[id] = true;
    else delete next[id];
  }
  table.setRowSelection(() => next);
}

/** Applies a drag event to the table; returns the drag state to keep and,
 * once a drag is kept, the next shift-click anchor. */
export function applySelectDrag<T>(
  table: Table<T>,
  drag: SelectDrag,
  event: SelectDragEvent,
): { readonly drag: SelectDrag; readonly anchor?: string } {
  switch (event._tag) {
    case 'SelectDragStarted': {
      const row = table.getCoreRowModel().rowsById[event.rowId];
      if (!row?.getCanSelect()) return { drag: null };
      const snapshot = { ...table.getState().rowSelection };
      selectRows(table, snapshot, [event.rowId], event.selected);
      return { drag: { selected: event.selected, snapshot, moving: false } };
    }
    case 'SelectDragMoved':
      if (!drag) return { drag };
      selectRows(table, drag.snapshot, event.rowIds, drag.selected);
      return { drag: drag.moving ? drag : { ...drag, moving: true } };
    case 'SelectDragEnded':
      if (!drag) return { drag: null };
      if (!event.keep) {
        table.setRowSelection(() => ({ ...drag.snapshot }));
        return { drag: null };
      }
      return { drag: null, anchor: event.anchorId };
  }
}

/** The nearest box that scrolls vertically, else null for the page. */
function scrollerOf(from: HTMLElement): HTMLElement | null {
  const doc = from.ownerDocument;
  let box: HTMLElement | null = from.parentElement;
  while (box && box !== doc.body && box !== doc.documentElement) {
    const overflow = getComputedStyle(box).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && box.scrollHeight > box.clientHeight)
      return box;
    box = box.parentElement;
  }
  return null;
}

/** Starts a drag from a press in a row's selection cell. The press decides
 * nothing until it leaves its row: a press released in place is the click
 * (already answered on the press, and its click swallowed). At most one
 * range a frame goes out, so a fast pointer lands on the latest range. */
export function startSelectDrag(
  event: PointerEvent,
  cell: HTMLElement,
  send: (event: SelectDragEvent) => void,
): boolean {
  if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey)
    return false;
  const tr = cell.closest<HTMLElement>('tr[data-row-id]');
  const table = tr?.closest('table');
  if (!tr || !table || tr.parentElement?.tagName !== 'TBODY' || tr.dataset.selectable !== 'true')
    return false;
  const doc = cell.ownerDocument,
    view = doc.defaultView ?? window;
  // Body rows in order: the port may give each row (or group) its own tbody.
  const trs = () =>
    Array.from(table.querySelectorAll<HTMLElement>(':scope > tbody > tr[data-row-id]'));
  const startIndex = trs().indexOf(tr);
  if (startIndex === -1) return false;
  const rowId = tr.dataset.rowId!;
  const pointerId = event.pointerId;
  const slop = event.pointerType === 'touch' ? 10 : 2;
  const startY = event.clientY;
  let y = event.clientY,
    current = startIndex,
    applied = startIndex,
    gate = 0,
    frame = 0,
    last = 0,
    dragging = false;
  const scroller = scrollerOf(table);
  const head = table.querySelector(':scope > thead');
  const ids = (to: number) => {
    const list = trs();
    const out: string[] = [];
    for (let i = Math.min(startIndex, to); i <= Math.max(startIndex, to); i++) {
      const id = list[i]?.dataset.rowId;
      if (id) out.push(id);
    }
    return out;
  };
  const apply = (to: number) => {
    applied = to;
    send({ _tag: 'SelectDragMoved', rowIds: ids(to) });
  };
  // The first change goes out at once; any more in the same frame wait for
  // it, and only the latest one is drawn.
  const request = () => {
    if (gate || current === applied) return;
    apply(current);
    gate = requestAnimationFrame(() => {
      gate = 0;
      request();
    });
  };
  /** The row under the pointer's height, clamped to the first and last. */
  const indexAt = (clientY: number) => {
    const list = trs();
    for (let i = 0; i < list.length; i++)
      if (clientY < list[i]!.getBoundingClientRect().bottom) return i;
    return list.length - 1;
  };
  const track = () => {
    const index = indexAt(y);
    if (!dragging) {
      if (index === startIndex || Math.abs(y - startY) < slop) return;
      dragging = true;
      doc.getSelection()?.removeAllRanges();
    }
    if (index === current) return;
    current = index;
    request();
  };
  // Scrolls toward an edge the pointer is near and has moved toward:
  // depth² × 14px a frame at 60Hz, faster the deeper into the 48px zone.
  const ZONE = 48;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const dt = last ? Math.min(now - last, 50) / (1000 / 60) : 1;
    last = now;
    if (!dragging) return;
    const rect = scroller?.getBoundingClientRect();
    let top = rect ? rect.top : 0;
    const bottom = rect ? rect.bottom : view.innerHeight;
    // Clear of a header stuck to the box's top.
    const headBottom = head?.getBoundingClientRect().bottom;
    if (headBottom !== undefined && headBottom > top && headBottom < top + ZONE * 2)
      top = headBottom;
    let step = 0;
    if (y > bottom - ZONE && y > startY + slop) {
      const depth = Math.min(1, (y - (bottom - ZONE)) / ZONE);
      step = Math.max(1, depth * depth * 14);
    } else if (y < top + ZONE && y < startY - slop) {
      const depth = Math.min(1, (top + ZONE - y) / ZONE);
      step = -Math.max(1, depth * depth * 14);
    }
    if (!step) return;
    if (scroller) scroller.scrollTop += step * dt;
    else view.scrollBy(0, step * dt);
  };
  const onMove = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    y = ev.clientY;
    track();
  };
  // Scrolling (by the edge or the wheel) moves rows under a still pointer.
  const onScroll = () => track();
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || !dragging) return;
    // Not the table's Escape (clear all) nor a dialog's around it.
    ev.preventDefault();
    ev.stopPropagation();
    end(false);
  };
  const noSelect = (ev: Event) => ev.preventDefault();
  // The click the press ends in would toggle the pressed row again: the
  // press already did. Gone after that click or the next press, so it never
  // eats a later one.
  const swallowClick = (ev: MouseEvent) => {
    if (ev.detail === 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    unswallow();
  };
  const unswallow = () => {
    view.removeEventListener('click', swallowClick, true);
    view.removeEventListener('pointerdown', unswallow, true);
  };
  const onUp = (ev: PointerEvent) => {
    if (ev.pointerId === pointerId) end(true);
  };
  const onCancel = (ev: PointerEvent) => {
    if (ev.pointerId === pointerId) end(false);
  };
  const cancel = () => end(false);
  const cleanup = () => {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(gate);
    view.removeEventListener('pointermove', onMove);
    view.removeEventListener('pointerup', onUp);
    view.removeEventListener('pointercancel', onCancel);
    view.removeEventListener('blur', cancel);
    view.removeEventListener('keydown', onKey, true);
    (scroller ?? view).removeEventListener('scroll', onScroll);
    doc.removeEventListener('selectstart', noSelect);
  };
  function end(keep: boolean) {
    cleanup();
    if (keep) {
      // Whatever the last frame held back.
      if (current !== applied) apply(current);
      send({
        _tag: 'SelectDragEnded',
        keep,
        anchorId: trs()[current]?.dataset.rowId ?? rowId,
      });
    } else send({ _tag: 'SelectDragEnded', keep });
    view.addEventListener('click', swallowClick, true);
    view.addEventListener('pointerdown', unswallow, true);
    setTimeout(unswallow);
  }
  // A touch would otherwise hand the pointer to the browser's scrolling.
  if (event.target instanceof Element && event.target.hasPointerCapture?.(pointerId))
    event.target.releasePointerCapture(pointerId);
  view.addEventListener('pointermove', onMove);
  view.addEventListener('pointerup', onUp);
  view.addEventListener('pointercancel', onCancel);
  view.addEventListener('blur', cancel);
  view.addEventListener('keydown', onKey, true);
  (scroller ?? view).addEventListener('scroll', onScroll, { passive: true });
  doc.addEventListener('selectstart', noSelect);
  frame = requestAnimationFrame(tick);
  // The pressed row answers now; its click is swallowed on release.
  send({ _tag: 'SelectDragStarted', rowId, selected: tr.dataset.selected !== 'true' });
  return true;
}
