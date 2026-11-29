import { defineSilentMountWithArgs } from '../silent-mount';
// Fluid Functionalism f801409, registry/default/data-table.tsx rowGhost.
import { Effect, Schema } from 'effect';
import { CustomElement } from 'foldkit';
import '../../shared/data-table/ghost.css';
import { mountRowGhost } from '../../shared/data-table/row-ghost-runtime';

import { Point, pointProperty } from '../../shared/data-table/ghost-surface';

export const Surface = CustomElement.define({
  tag: 'ff-data-table-row-ghost',
  properties: { [pointProperty]: Point },
  events: {},
});
export const Mounted = defineSilentMountWithArgs('DataTable.RowGhost', {
  args: { itemId: Schema.String, rowIds: Schema.Array(Schema.String) },
  execute: ({ element, itemId, rowIds }) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        element instanceof HTMLElement ? mountRowGhost(element, itemId, rowIds) : () => {},
      ),
      (dispose) => Effect.sync(dispose),
    ).pipe(Effect.andThen(Effect.never)),
});

export { mountRowGhost } from '../../shared/data-table/row-ghost-runtime';
