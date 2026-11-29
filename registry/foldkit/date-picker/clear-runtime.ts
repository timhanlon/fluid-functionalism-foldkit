import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'foldkit';
import { mountClearButton } from '../../shared/date-picker/behaviour';
export { mountClearButton } from '../../shared/date-picker/behaviour';
import { Message } from './state';
export const ClearMounted = Mount.defineStream('DatePicker.ClearPresence', {
  messages: [Message.ClearExited, Message.Noop],
  execute: ({ element }) =>
    Stream.callback<typeof Message.ClearExited.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountClearButton(element, (generation) =>
                Queue.offerUnsafe(queue, Message.ClearExited({ generation })),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
