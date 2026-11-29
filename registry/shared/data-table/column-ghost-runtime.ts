import * as style from './classes';
import { mountDropLine } from './drop-line';
// Fluid Functionalism f801409, registry/default/data-table.tsx header copy.
import { copyTheme, trackPoint } from './ghost-surface';
import { copyVisual } from './visual-copy';

export function mountColumnGhost(
  host: HTMLElement,
  itemId: string,
  /** `move` re-parents the ghost into the body (the Foldkit port);
   * `top-layer` shows it as a manual popover where the renderer put it (the
   * Effect UI port, whose renderer owns the node). */
  mode: 'move' | 'top-layer' = 'move',
): () => void {
  const root = host.parentElement?.closest<HTMLElement>('[data-ff-table]');
  const viewport = root?.querySelector<HTMLElement>('[data-table-root]');
  const table = viewport?.querySelector<HTMLTableElement>(':scope > table');
  const head = root
    ?.querySelector<HTMLElement>(`[data-draggable-id="${CSS.escape(itemId)}"]`)
    ?.closest<HTMLElement>('th');
  if (!root || !viewport || !table || !head) return () => {};
  const doc = host.ownerDocument,
    rect = head.getBoundingClientRect();
  copyTheme(host, root, viewport);
  Object.assign(host.style, {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  });
  const block = doc.createElement('div');
  block.dataset.slot = 'data-table-drag-block';
  block.className = style.dragBlock + ' inset-y-0';
  const copy = doc.createElement('table');
  copy.className = table.className;
  Object.assign(copy.style, {
    tableLayout: 'fixed',
    minWidth: '0',
    width: `${rect.width}px`,
    fontSize: getComputedStyle(table).fontSize,
    lineHeight: getComputedStyle(table).lineHeight,
  });
  copy.style.setProperty(
    '--table-cell-py',
    getComputedStyle(head).getPropertyValue('--table-cell-py'),
  );
  const part = doc.createElement('thead');
  const row = doc.createElement('tr');
  row.className = head.parentElement!.className;
  row.style.height = `${rect.height}px`;
  const cell = copyVisual(head);
  for (const name of [
    'data-dragged',
    'data-pinned',
    'data-pin-edge',
    'data-head-hover',
    'data-held',
  ])
    cell.removeAttribute(name);
  Object.assign(cell.style, {
    boxSizing: 'border-box',
    position: 'relative',
    left: 'auto',
    right: 'auto',
    width: `${rect.width}px`,
    minWidth: `${rect.width}px`,
    maxWidth: `${rect.width}px`,
  });
  row.append(cell);
  part.append(row);
  copy.append(part);
  block.append(copy);
  host.append(block);
  const originX = Number(
    root.dataset.dragOriginX ?? rect.left + Number(root.dataset.dragOffsetX ?? 0),
  );
  if (mode === 'move') doc.body.append(host);
  else host.showPopover();
  const line = mountDropLine(viewport, table, 'column', [head.dataset.column!], head);
  const stopTracking = trackPoint(host, (point) => {
    line.paint(point.dropIndex);
    const box = viewport.getBoundingClientRect();
    const x = Math.min(Math.max(point.x - originX, box.left - rect.left), box.right - rect.right);
    host.style.transform = `translateX(${x}px)`;
  });
  return () => {
    stopTracking();
    line.dispose();
    if (mode === 'move') host.remove();
  };
}
