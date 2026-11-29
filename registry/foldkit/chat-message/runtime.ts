import { defineSilentMountWithArgs } from '../silent-mount';
import { Effect, Schema } from 'effect';
import { mountChatMessage } from '../../shared/chat-message/behaviour';
/** Entrance finishes before position-only FLIP begins. Measuring subtracts the
 * current translation so an interrupted layout spring continues from where it
 * is actually painted, rather than stacking a second jump on top. */
export const Mounted = defineSilentMountWithArgs('ChatMessage.Motion', {
  args: { entrance: Schema.Boolean },
  execute: ({ element, entrance }) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        element instanceof HTMLElement ? mountChatMessage(element, entrance) : () => {},
      ),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
