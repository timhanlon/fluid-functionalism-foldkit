import { defineSilentMount } from '../silent-mount';
import { Effect } from 'effect';
import { mountCardGroup } from '../../shared/card/behaviour';
export const Mounted = defineSilentMount('CardGroup.HoverAndDividers', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => (element instanceof HTMLElement ? mountCardGroup(element) : () => {})),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
