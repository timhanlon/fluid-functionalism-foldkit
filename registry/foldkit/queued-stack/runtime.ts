import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'foldkit';
import { mountQueuedStack } from '../../shared/queued-stack/behaviour';
import { Message } from './messages';

type RuntimeMessage = Extract<Message, { readonly _tag: 'Reordered' }>;
/** Geometry, hover/tap expansion, enqueue recoil and drag-to-reorder. */
export const Mounted = Mount.defineStream('QueuedStack.Visuals', {
  messages: [Message.Reordered],
  execute: ({ element }) =>
    Stream.callback<RuntimeMessage>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountQueuedStack(element, (ids) =>
                Queue.offerUnsafe(queue, Message.Reordered({ ids })),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
