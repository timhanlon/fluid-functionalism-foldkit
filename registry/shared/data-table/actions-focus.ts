// Fluid Functionalism 1f71664 data-table.tsx DataTableSelectionBar settleFocus.
// The selection actions menu hands focus back to what held it when it
// opened. That is the Actions button only when a key pressed it: there the
// button is the right place and its ring the right mark. Opened by a
// pointer click, or by ⌘K while the button still held focus from an earlier
// click, the keys belong to the table, and the ring lit on a button nobody
// went to. Focus goes to the table's row instead (its tab stop), or nowhere.

/** The Actions button's id, from the table's. */
export const actionsButtonId = (tableId: string) => `${tableId}-selection-actions-button`;

/** Whether the closing menu leaves focus on the Actions button. */
export const returnsToActionsButton = (keyed: boolean) => keyed;

/** Redirects the first focus that lands back on the Actions button, once
 * the menu has closed (its exit animation), to the table's tab-stop row,
 * or blurs it. Later focus is the reader's own. */
export function settleActionsFocus(tableId: string, doc: Document = document): void {
  const button = doc.getElementById(actionsButtonId(tableId));
  // A click with no pointer behind it (detail 0: assistive tech, or a key
  // the browser turned into a click) counts as a key press, as upstream's.
  if (!button || button.dataset.keyClick === 'true') return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const redirect = (event: Event) => {
    // Only where focus first lands.
    doc.removeEventListener('focusin', redirect, true);
    clearTimeout(timer);
    if (event.target !== button) return;
    const row = doc
      .getElementById(tableId)
      ?.querySelector<HTMLElement>('tbody tr[data-row-id][tabindex="0"]');
    if (row) row.focus({ preventScroll: true });
    else button.blur();
  };
  doc.addEventListener('focusin', redirect, true);
  timer = setTimeout(() => doc.removeEventListener('focusin', redirect, true), 1000);
}

/** Marks each Actions button press with whether it came from a pointer
 * (`data-key-click`), for settleActionsFocus. Returns the cleanup. */
export function markActionsClicks(doc: Document): () => void {
  const mark = (event: MouseEvent) => {
    const button =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>('[id$="-selection-actions-button"]')
        : null;
    if (button) button.dataset.keyClick = String(event.detail === 0);
  };
  doc.addEventListener('click', mark, true);
  return () => doc.removeEventListener('click', mark, true);
}
