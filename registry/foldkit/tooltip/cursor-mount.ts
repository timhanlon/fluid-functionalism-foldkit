// Foldkit's Mount for the cursor-following tooltip; the DOM logic is the
// neutral trackCursor, which the Effect UI tooltip mounts itself.
import { Effect } from 'effect';
import { defineSilentMount } from '../silent-mount';
import { trackCursor } from '../../shared/tooltip/cursor';

/** Visual translation only; trigger interactions belong to Tooltip.view. */
export const CursorFollow = defineSilentMount('Tooltip.CursorFollow', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => trackCursor(element)),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
