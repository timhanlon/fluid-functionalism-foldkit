import { mountPopupKeys } from '../popup/keys';

export const mountSelectKeys = (field: HTMLElement) =>
  mountPopupKeys(field, { trigger: '[aria-haspopup=listbox]', rows: '[role=option]' });

/** Where the pointer last was, so an opening backdrop can tell whether the
 * press that opened it left the pointer on the trigger. */
let lastPointer: { readonly x: number; readonly y: number } | null = null;
const trackPointer = (event: PointerEvent) => {
  lastPointer = { x: event.clientX, y: event.clientY };
};
if (typeof document !== 'undefined') {
  document.addEventListener('pointermove', trackPointer, true);
  document.addEventListener('pointerdown', trackPointer, true);
}

/** A Select's open backdrop covers its trigger, which then loses `:hover`.
 * Upstream's trigger stays uncovered, so it keeps its hover fill while the
 * pointer is over it and loses it when the pointer moves on. Mounted on the
 * backdrop, this marks the open trigger the same way (`data-pointer-over`). */
export function mountBackdropHover(backdrop: Element): () => void {
  const doc = backdrop.ownerDocument;
  const trigger = () => doc.querySelector<HTMLElement>('.ff-select-trigger[aria-expanded="true"]');
  const markAt = (x: number, y: number) => {
    // An always-mounted backdrop (Effect UI's) is idle while its Select is
    // closed; Foldkit's exists only while open.
    if (backdrop.hasAttribute('data-closed')) return false;
    const open = trigger();
    if (!open) return false;
    const r = open.getBoundingClientRect();
    open.toggleAttribute(
      'data-pointer-over',
      x >= r.left && x < r.right && y >= r.top && y < r.bottom,
    );
    return true;
  };
  const move = (event: PointerEvent) => void markAt(event.clientX, event.clientY);
  // Marks the trigger as it opens (the Effect UI backdrop is always mounted;
  // Foldkit's mounts as the Select opens).
  const opened = () => {
    if (lastPointer) markAt(lastPointer.x, lastPointer.y);
  };
  const expansions = new MutationObserver(opened);
  expansions.observe(doc.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-expanded'],
  });
  opened();
  doc.addEventListener('pointermove', move, true);
  return () => {
    expansions.disconnect();
    doc.removeEventListener('pointermove', move, true);
    for (const each of doc.querySelectorAll('.ff-select-trigger[data-pointer-over]'))
      each.removeAttribute('data-pointer-over');
  };
}
