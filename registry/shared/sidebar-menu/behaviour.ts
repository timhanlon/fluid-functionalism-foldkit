import { shapeRadius } from '../shape';
import { mountHover } from '../../../src/fluid-hover/engine';
import { mountListFocus } from '../list-focus';
import '../../../src/fluid-hover/styles.css';

/** Hover on the menu's own rows, the focus ring and arrow, Home and End keys
 * that move focus without selecting. */
export function mountSidebarMenu(element: HTMLElement, focusRing: boolean): () => void {
  const rows = () =>
    [...element.querySelectorAll<HTMLElement>('.ff-sidebar-menu-button')].filter(
      (row) => row.closest('.ff-sidebar-menu') === element,
    );
  const hover = mountHover(element, {
    itemSelector: '.ff-sidebar-menu-button',
    ownsItem: (item) => item.closest('.ff-sidebar-menu') === element,
    nearest: true,
    axis: 'y',
    selectedAttribute: 'aria-current',
    keyboardNavigation: false,
    radius: () => `${shapeRadius(element.dataset.radius, 8, 20, 1)}px`,
  });
  const disposeFocus = focusRing ? mountListFocus(element, rows) : () => {};
  const key = (event: KeyboardEvent) => {
    const buttons = rows().filter((row) => !row.matches(':disabled,[aria-disabled=true]'));
    const current = buttons.indexOf(event.target as HTMLElement);
    if (current < 0) return;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : event.key === 'ArrowDown' || event.key === 'ArrowRight'
            ? (current + 1) % buttons.length
            : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
              ? (current - 1 + buttons.length) % buttons.length
              : -1;
    if (next < 0) return;
    event.preventDefault();
    event.stopPropagation();
    buttons[next]?.focus();
  };
  element.addEventListener('keydown', key);
  return () => {
    element.removeEventListener('keydown', key);
    disposeFocus();
    hover.dispose();
  };
}
