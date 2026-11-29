import { defineSilentMountWithArgs } from '../silent-mount';
// Fluid Functionalism f801409, registry/default/data-table.tsx header copy.
import { Effect, Schema } from 'effect';
import { CustomElement } from 'foldkit';
import { Point, pointProperty } from '../../shared/data-table/ghost-surface';
import '../../shared/data-table/ghost.css';
import { mountColumnGhost } from '../../shared/data-table/column-ghost-runtime';

export const Surface = CustomElement.define({
  tag: 'ff-data-table-column-ghost',
  properties: { [pointProperty]: Point },
  events: {},
});
export const Mounted = defineSilentMountWithArgs('DataTable.ColumnGhost', {
  args: { itemId: Schema.String },
  execute: ({ element, itemId }) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        element instanceof HTMLElement ? mountColumnGhost(element, itemId) : () => {},
      ),
      (dispose) => Effect.sync(dispose),
    ).pipe(Effect.andThen(Effect.never)),
});

export { mountColumnGhost } from '../../shared/data-table/column-ghost-runtime';
