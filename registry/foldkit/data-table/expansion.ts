// Fluid Functionalism f801409, data-table.tsx expansion layout effect.
import { Schema } from 'effect';
import { CustomElement } from 'foldkit';
import { expansionProperty, mountExpansion } from '../../shared/data-table/expansion-runtime';

export { expansionProperty, mountExpansion };

export const Surface = CustomElement.define({
  tag: 'ff-data-table-surface',
  properties: { [expansionProperty]: Schema.String },
  events: {},
});
