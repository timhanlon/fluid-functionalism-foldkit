import { defineSilentMount } from '../silent-mount';
import { Effect } from 'effect';
import { mountScrollArea } from '../../shared/scroll-area/behaviour';
export { mountScrollArea };
export const ScrollArea = defineSilentMount('ScrollArea.Mount', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => (element instanceof HTMLElement ? mountScrollArea(element) : () => {})),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
