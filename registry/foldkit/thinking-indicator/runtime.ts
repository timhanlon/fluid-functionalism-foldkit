import { defineSilentMount } from '../silent-mount';
import { Effect } from 'effect';
import { mountThinkingIndicator } from '../../shared/thinking-indicator/behaviour';
export const Mounted = defineSilentMount('ThinkingIndicator.Motion', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        element instanceof HTMLElement ? mountThinkingIndicator(element) : () => {},
      ),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
