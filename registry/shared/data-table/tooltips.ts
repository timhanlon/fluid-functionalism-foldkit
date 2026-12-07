import type { Table } from '@tanstack/table-core';

/** The leading columns' tooltips (upstream 0a430b9): each names what the
 * next click does. Pointer only: arrow keys and Escape's refocus land on the
 * boxes with the pointer elsewhere. */

/** Select all's: a dash selects the rest, a check clears them. Counts the
 * top-level rows the search leaves, on every page (the footer's number). */
export function selectAllTip<T>(table: Table<T>): string {
  const count = table.getFilteredRowModel().rows.filter((row) => row.getCanSelect()).length;
  return `${table.getIsAllRowsSelected() ? 'Unselect' : 'Select'} all ${count}`;
}

export const rowSelectTip = (selected: boolean) => (selected ? 'Unselect' : 'Select');
/** The key that does the same from the row. */
export const rowSelectKeys = ['X'] as const;

export const rowMoveTip = 'Drag to move';
/** Alt + ↑ / ↓ moves the row from the keyboard. */
export function rowMoveKeys(): readonly string[] {
  const mac =
    typeof navigator !== 'undefined' &&
    /mac|iphone|ipad/i.test(
      (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
        ?.platform ||
        navigator.platform ||
        '',
    );
  return [mac ? '⌥' : 'Alt', '↑', '↓'];
}
