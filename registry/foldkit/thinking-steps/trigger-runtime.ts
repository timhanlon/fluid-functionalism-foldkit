import { defineSilentMount } from '../silent-mount';
import { Effect } from 'effect';
import { mountThinkingTrigger } from '../../shared/thinking-steps/trigger';
export const TriggerMounted = defineSilentMount('ThinkingSteps.TriggerMotion', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        element instanceof HTMLElement ? mountThinkingTrigger(element) : () => {},
      ),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
