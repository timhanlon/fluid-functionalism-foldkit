import { defineSilentMountWithArgs } from '../silent-mount';
import { Effect, Schema } from 'effect';
import { mountThinkingEntrance } from '../../shared/thinking-steps/entrance';
export const Entered = defineSilentMountWithArgs('ThinkingSteps.Entrance', {
  args: { kind: Schema.Literals(['step', 'source', 'image']), delay: Schema.Number },
  execute: ({ element, kind, delay }) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        element instanceof HTMLElement ? mountThinkingEntrance(element, kind, delay) : () => {},
      ),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
