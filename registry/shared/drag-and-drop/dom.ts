// The DOM reads and writes a sortable drag needs, as @foldkit/ui's
// dragAndDrop does them: containers carry data-droppable-id, items
// data-sortable-id, and the focusable handle data-draggable-id.
import type { Direction, DropTarget, Orientation } from './machine';

const byAttr = (name: string, value: string) => `[${name}="${CSS.escape(value)}"]`;

/** The container under the point, and the index the pointer would insert at:
 * before the first item whose midpoint it hasn't passed. */
export function resolveDropTarget(
  clientX: number,
  clientY: number,
  orientation: Orientation,
): DropTarget | null {
  const container = document
    .elementsFromPoint(clientX, clientY)
    .find((element) => element.hasAttribute('data-droppable-id'));
  const containerId = container?.getAttribute('data-droppable-id');
  if (!container || !containerId) return null;
  const items = [...container.querySelectorAll('[data-sortable-id]')];
  const index = items.findIndex((item) => {
    const rect = item.getBoundingClientRect();
    return orientation === 'Vertical'
      ? clientY < rect.top + rect.height / 2
      : clientX < rect.left + rect.width / 2;
  });
  return { containerId, index: index < 0 ? items.length : index };
}

/** Where a keyboard move lands: the next or previous slot in the container,
 * or the first slot of the next or previous container. */
export function resolveKeyboardMove(config: {
  readonly itemId: string;
  readonly containerId: string;
  readonly index: number;
  readonly direction: Direction;
}): { readonly targetContainerId: string; readonly targetIndex: number } {
  const { direction } = config;
  if (direction === 'NextContainer' || direction === 'PreviousContainer') {
    const containers = [...document.querySelectorAll<HTMLElement>('[data-droppable-id]')];
    const at = Math.max(
      0,
      containers.findIndex((element) => element.dataset.droppableId === config.containerId),
    );
    const next =
      direction === 'NextContainer' ? Math.min(at + 1, containers.length - 1) : Math.max(at - 1, 0);
    return {
      targetContainerId: containers[next]?.dataset.droppableId ?? config.containerId,
      targetIndex: 0,
    };
  }
  const container = document.querySelector(byAttr('data-droppable-id', config.containerId));
  if (!container) return { targetContainerId: config.containerId, targetIndex: config.index };
  const count = [...container.querySelectorAll<HTMLElement>('[data-sortable-id]')].filter(
    (item) => item.dataset.sortableId !== config.itemId,
  ).length;
  const forward = direction === 'Down' || direction === 'Right';
  return {
    targetContainerId: config.containerId,
    targetIndex: forward ? Math.min(config.index + 1, count) : Math.max(config.index - 1, 0),
  };
}

export function focusDraggable(itemId: string): void {
  document.querySelector<HTMLElement>(byAttr('data-draggable-id', itemId))?.focus();
}

const EDGE = 40;
const MAX_SPEED = 15;
/** Scrolls the window while the pointer is near its top or bottom edge. */
export function autoScroll(clientY: number): void {
  const fromBottom = window.innerHeight - clientY;
  if (clientY < EDGE) window.scrollBy(0, -MAX_SPEED * (1 - clientY / EDGE));
  else if (fromBottom < EDGE) window.scrollBy(0, MAX_SPEED * (1 - fromBottom / EDGE));
}

/** Give the carried item a fixed hit layer. Underlying drop targets are
 * still discoverable through elementsFromPoint, without restyling the page. */
export function mountDragShield(): () => void {
  const shield = document.createElement('div');
  shield.className = 'fixed inset-0 z-[var(--z-popover,60)] cursor-grabbing select-none';
  shield.setAttribute('aria-hidden', 'true');
  shield.setAttribute('data-drag-shield', '');
  document.body.append(shield);
  return () => shield.remove();
}
