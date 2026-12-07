/** The whole search band is the field: a press on its padding, hover fill or
 * icon puts the caret in the input instead of doing nothing (upstream
 * DropdownSearch's onPointerDown). A press on the input itself keeps its
 * native caret placement and selection. */
export function mountSearchBandFocus(header: HTMLElement, input: HTMLInputElement): () => void {
  const press = (event: PointerEvent) => {
    if (event.target === input) return;
    event.preventDefault();
    input.focus();
  };
  header.addEventListener('pointerdown', press);
  return () => header.removeEventListener('pointerdown', press);
}
