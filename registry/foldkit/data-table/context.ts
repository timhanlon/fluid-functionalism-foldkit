import { defineSilentMountWithArgs } from '../silent-mount';
import { Effect, Schema } from 'effect';
import { mountSelectionPortal } from '../../shared/data-table/context-runtime';

export * from '../../shared/data-table/context-runtime';

export const SelectionPortal = defineSilentMountWithArgs('DataTable.SelectionPortal', {
  args: { rootId: Schema.String },
  execute: ({ element, rootId }) =>
    Effect.acquireRelease(
      Effect.sync(() => mountSelectionPortal(element, rootId)),
      (dispose) => Effect.sync(dispose),
    ).pipe(Effect.andThen(Effect.never)),
});
