import { defineSilentMount } from '../silent-mount';
import { Effect } from 'effect';
import { mountTable } from '../../shared/table/behaviour';
export { refreshLayout, mountTable } from '../../shared/table/behaviour';
export const Mounted = defineSilentMount('Table.Hover', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => (element instanceof HTMLElement ? mountTable(element) : () => {})),
      (dispose) => Effect.sync(dispose),
    ).pipe(Effect.andThen(Effect.never)),
});
