import { Animation } from '@foldkit/ui';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'foldkit';
import { mountScroller, mountScrollButton } from '../../shared/message-scroller/behaviour';
import { Message } from './state';
export { mountScroller } from '../../shared/message-scroller/behaviour';
export const Mounted = Mount.defineStream('MessageScroller.Geometry', {
  args: { lifetime: Schema.Number },
  messages: [Message.AtEndChanged],
  execute: ({ element, lifetime }) =>
    Stream.callback<typeof Message.AtEndChanged.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountScroller(element, (atEnd) =>
                Queue.offerUnsafe(queue, Message.AtEndChanged({ atEnd, lifetime })),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
export const ButtonMounted = Mount.defineStream('MessageScroller.ButtonMotion', {
  args: { lifetime: Schema.Number },
  messages: [Message.Animation],
  execute: ({ element, lifetime }) =>
    Stream.callback<typeof Message.Animation.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountScrollButton(element, (generation) =>
                Queue.offerUnsafe(
                  queue,
                  Message.Animation({
                    lifetime,
                    message: Animation.Message.EndedAnimation({ generation }),
                  }),
                ),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
