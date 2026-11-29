import { defineSilentMount } from '../silent-mount';
// Adapted from Fluid Functionalism f801409, registry/default/data-table.tsx.
import { Effect } from 'effect';
import { mountFrozen } from '../../shared/data-table/frozen-runtime';

export {
  frozenMirrorIds,
  highlightFrame,
  refreshLayout,
  mountFrozen,
} from '../../shared/data-table/frozen-runtime';
export const Mounted = defineSilentMount('DataTable.Frozen', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => (element instanceof HTMLElement ? mountFrozen(element) : () => {})),
      (dispose) => Effect.sync(dispose),
    ).pipe(Effect.andThen(Effect.never)),
});
