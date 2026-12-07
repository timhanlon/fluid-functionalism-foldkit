// A one-line text cell's editor (upstream 0a430b9 CellTextEditor): a bare
// textarea on the cell's own line while its text fits; once it is wider
// than the cell, a raised field over the cells beside and below (a
// hairline, the card fill, the shape's corners), as wide as the text up to
// 400px, past which the text wraps and the field grows down. Its first line
// stays where the cell's text was. Enter finishes.
//
// At rest the cell shows its text cut short with an ellipsis: a span under
// the textarea, whose own text stays transparent until it has focus (a
// textarea can't draw an ellipsis). The views render both; this runtime
// raises and sizes the field while it has focus.

import type { Editor } from './types';

/** Whether an editable cell's editor is this one-line text field: a text
 * editor on a one-line column, and a link only while F2 or a click edits
 * it (at rest a link is a link). The cell then keeps its overflow for the
 * raised field (its `data-text-editor`). */
export function isCellText(
  editable: boolean | undefined,
  editor: Editor | undefined,
  lines: unknown,
  linkEditing: boolean,
): boolean {
  if (!editable || !editor || lines !== 1) return false;
  if (typeof editor === 'string') return editor === 'text';
  return editor.type === 'text' && (!editor.link || linkEditing);
}

/** The widest a raised cell editor grows; longer text wraps inside it. */
export const EXPANDED_MAX = 400;

export const box = 'relative block h-[1lh] min-w-0';
export const rest =
  'block h-[1lh] truncate peer-focus:invisible data-[empty=true]:text-muted-foreground';
export const field = (radius?: 'rounded' | 'pill' | 'sharp') =>
  [
    'peer absolute inset-0 z-[1] block h-[1lh] w-full min-w-0 resize-none overflow-hidden whitespace-nowrap bg-transparent p-0 text-[length:inherit] leading-[inherit] text-foreground outline-none cursor-text placeholder:text-muted-foreground',
    // At rest the span under it shows the text, ellipsis included.
    '[&:not(:focus)]:text-transparent [&:not(:focus)]:placeholder:text-transparent',
    // Raised: out 9px (8px padding, the hairline) and up to the row's top,
    // its padding putting the first line where the cell's was.
    'data-[cell-expanded]:right-auto data-[cell-expanded]:bottom-auto data-[cell-expanded]:-left-[9px] data-[cell-expanded]:-top-(--table-cell-py) data-[cell-expanded]:z-30',
    'data-[cell-expanded]:min-h-[calc(1lh+2*var(--table-cell-py))] data-[cell-expanded]:border data-[cell-expanded]:border-border data-[cell-expanded]:bg-card data-[cell-expanded]:px-2 data-[cell-expanded]:py-[calc(var(--table-cell-py)-1px)]',
    'data-[cell-expanded]:whitespace-pre-wrap data-[cell-expanded]:[overflow-wrap:anywhere]',
    // Spelled out for Tailwind's scan: shapeClass's corners, raised only.
    radius === 'sharp'
      ? 'data-[cell-expanded]:rounded-[1px]'
      : radius === 'pill'
        ? 'data-[cell-expanded]:rounded-[20px]'
        : 'data-[cell-expanded]:rounded-lg',
  ].join(' ');

const SELECTOR = 'textarea[data-cell-text]';

let measureContext: CanvasRenderingContext2D | null | undefined;
/** The width of a value on one line, in the field's own font. */
function textWidth(element: HTMLElement, text: string) {
  if (measureContext === undefined)
    measureContext = document.createElement('canvas').getContext('2d');
  if (!measureContext) return 0;
  const style = getComputedStyle(element);
  measureContext.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return measureContext.measureText(text).width;
}

/** The raised width for a field, or null while its text fits the cell. */
export function raisedWidth(
  text: number,
  room: number,
  cellLeft: number,
  edge: number | undefined,
): number | null {
  if (text <= room) return null;
  // Stops short of the frozen columns on the right (or the box's edge) and
  // wraps instead: past them it slid under the row menus. From the field's
  // left edge (9px out from its cell's text), 4px clear of that edge.
  const cap =
    edge === undefined
      ? EXPANDED_MAX
      : Math.min(EXPANDED_MAX, Math.floor(edge - (cellLeft - 9) - 4));
  return Math.max(room + 18, Math.min(cap, Math.ceil(text) + 22));
}

function measure(field: HTMLTextAreaElement) {
  const parent = field.parentElement;
  const room = parent?.clientWidth ?? 0;
  const viewport = field.closest<HTMLElement>('[data-slot=scroll-area-viewport]');
  let edge: number | undefined;
  if (parent && viewport) {
    edge = viewport.getBoundingClientRect().right;
    field
      .closest('tr')
      ?.querySelectorAll<HTMLElement>('td[data-pinned=right]')
      .forEach((pinned) => {
        if (!pinned.contains(field)) edge = Math.min(edge!, pinned.getBoundingClientRect().left);
      });
  }
  const width = raisedWidth(
    textWidth(field, field.value || field.placeholder),
    room,
    parent?.getBoundingClientRect().left ?? 0,
    edge,
  );
  if (width === null) {
    lower(field);
    return;
  }
  field.setAttribute('data-cell-expanded', '');
  // Rows each stack on their own (z-10); the one holding the field lifts
  // above the rows after it (pin-css), so the field covers them.
  field.closest('tr')?.setAttribute('data-raised-editor', '');
  // Wrapping now: the line it scrolled along while it fit starts over.
  field.scrollLeft = 0;
  field.style.width = `${width}px`;
  // The raised field's height follows its wrapped text.
  field.style.height = '';
  field.style.height = `${field.scrollHeight}px`;
}

function lower(field: HTMLTextAreaElement) {
  field.removeAttribute('data-cell-expanded');
  field.closest('tr')?.removeAttribute('data-raised-editor');
  field.style.width = '';
  field.style.height = '';
}

/** Raises and sizes the table's one-line text fields while they have
 * focus, and holds the table still meanwhile: the field hangs from its
 * cell, and scrolled, it slid under the frozen columns and the header. */
export function mountCellText(root: HTMLElement): () => void {
  const hold = (field: HTMLTextAreaElement, on: boolean) => {
    const viewport = field.closest<HTMLElement>('[data-slot=scroll-area-viewport]');
    if (!viewport) return;
    // Counted: the next cell's field can open before this one closes.
    const open = (Number(viewport.dataset.textEditors) || 0) + (on ? 1 : -1);
    if (open > 0) {
      viewport.dataset.textEditors = String(open);
      viewport.setAttribute('data-scroll-held', '');
      root.setAttribute('data-text-editing', '');
    } else {
      delete viewport.dataset.textEditors;
      viewport.removeAttribute('data-scroll-held');
      root.removeAttribute('data-text-editing');
    }
  };
  let pressing = false;
  const pressed = () => {
    pressing = true;
  };
  const released = () => {
    pressing = false;
  };
  const focusIn = (event: FocusEvent) => {
    const field = event.target;
    if (!(field instanceof HTMLTextAreaElement) || !field.matches(SELECTOR)) return;
    // Opened, the caret goes to the end (as upstream's swap from the text
    // at rest puts it), wherever the click landed.
    const toEnd = () => field.setSelectionRange(field.value.length, field.value.length);
    toEnd();
    // A press puts the caret where it lands after focus: once it's up.
    if (pressing) field.addEventListener('mouseup', toEnd, { once: true });
    hold(field, true);
    measure(field);
  };
  const focusOut = (event: FocusEvent) => {
    const field = event.target;
    if (!(field instanceof HTMLTextAreaElement) || !field.matches(SELECTOR)) return;
    lower(field);
    hold(field, false);
  };
  const input = (event: Event) => {
    const field = event.target;
    if (field instanceof HTMLTextAreaElement && field.matches(SELECTOR)) measure(field);
  };
  const key = (event: KeyboardEvent) => {
    const field = event.target;
    if (
      event.key !== 'Enter' ||
      event.isComposing ||
      !(field instanceof HTMLTextAreaElement) ||
      !field.matches(SELECTOR)
    )
      return;
    // One line: Enter finishes.
    event.preventDefault();
    field.blur();
  };
  root.addEventListener('pointerdown', pressed, true);
  window.addEventListener('pointerup', released, true);
  root.addEventListener('focusin', focusIn);
  root.addEventListener('focusout', focusOut);
  root.addEventListener('input', input);
  root.addEventListener('keydown', key);
  return () => {
    root.removeEventListener('pointerdown', pressed, true);
    window.removeEventListener('pointerup', released, true);
    root.removeEventListener('focusin', focusIn);
    root.removeEventListener('focusout', focusOut);
    root.removeEventListener('input', input);
    root.removeEventListener('keydown', key);
    root.querySelectorAll<HTMLTextAreaElement>(SELECTOR).forEach((field) => {
      if (field === document.activeElement) hold(field, false);
      lower(field);
    });
  };
}
