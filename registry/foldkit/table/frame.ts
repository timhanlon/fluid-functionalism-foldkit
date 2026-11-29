import { Schema } from 'effect';
import { CustomElement } from 'foldkit';
import { frameCallbackProperty, type HighlightListener } from '../../shared/table/properties';
export {
  frameCallbackProperty,
  type FrameElement,
  type HighlightFrame,
  type HighlightListener,
} from '../../shared/table/properties';

/** Foldkit Prop refreshes this client-only view input on the native root. */
export const FrameSurface = CustomElement.define({
  tag: 'ff-table-surface',
  properties: {
    [frameCallbackProperty]: Schema.declare<HighlightListener | undefined>(
      (value): value is HighlightListener | undefined =>
        value === undefined || typeof value === 'function',
    ),
  },
  events: {},
});
