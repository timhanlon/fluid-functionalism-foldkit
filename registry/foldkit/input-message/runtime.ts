import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'foldkit';
import { mountInputMessage } from '../../shared/input-message/behaviour';
import { Message } from './state';

type RuntimeMessage = Extract<Message, { readonly _tag: 'SuggestionHovered' | 'HistoryStepped' }>;
/** Visual projection for the composer; the model owns every decision. */
export const Mounted = Mount.defineStream('InputMessage.Visuals', {
  messages: [Message.SuggestionHovered, Message.HistoryStepped],
  execute: ({ element }) =>
    Stream.callback<RuntimeMessage>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountInputMessage(
                element,
                (index) => Queue.offerUnsafe(queue, Message.SuggestionHovered({ index })),
                (step) => Queue.offerUnsafe(queue, Message.HistoryStepped({ step })),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
