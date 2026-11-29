import type { Column } from '@tanstack/table-core';
import type { Props } from './types';

/** Source utility slots are leading: a grip, then an empty selection box.
 * Other column arrangements retain each row's ordinary controls. */
export function markerColumns<T>(columns: readonly Column<T>[], props: Props<T, unknown>) {
  const select = columns.findIndex((column) => column.id === 'select');
  return {
    reorder: !!props.reorderRows && !props.loading && columns[0]?.id === 'drag',
    boxLeft: select === 0 ? 8 : select === 1 && columns[0]?.id === 'drag' ? 28 : -1,
  };
}
