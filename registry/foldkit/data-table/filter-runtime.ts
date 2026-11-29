import { defineSilentMount } from '../silent-mount';
import { Effect } from 'effect';
import { mountFilterVisuals } from '../../shared/data-table/filter-visuals';

export { mountFilterVisuals };

/** Native chip paint only; Input, Dropdown and DatePicker own editing,
 * focus, keyboard navigation and dismissal through their public primitives. */
export const FilterMounted = defineSilentMount('DataTable.FilterVisuals', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => mountFilterVisuals(element)),
      (dispose) => Effect.sync(dispose),
    ).pipe(Effect.andThen(Effect.never)),
});
