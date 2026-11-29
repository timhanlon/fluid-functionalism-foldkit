import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'foldkit';
import { Message } from './state';
import { mountAskUserQuestions } from '../../shared/ask-user-questions/behaviour';
type Emitted =
  | typeof Message.Chose.Type
  | typeof Message.Submitted.Type
  | typeof Message.WentBack.Type
  | typeof Message.Skipped.Type;
export const Runtime = Mount.defineStream('AskUserQuestions.Runtime', {
  messages: [Message.Chose, Message.Submitted, Message.WentBack, Message.Skipped],
  execute: ({ element }) =>
    Stream.callback<Emitted>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountAskUserQuestions(element, (event) =>
                Queue.offerUnsafe(
                  queue,
                  event._tag === 'Chose'
                    ? Message.Chose({ value: event.value })
                    : event._tag === 'Submitted'
                      ? Message.Submitted()
                      : event._tag === 'WentBack'
                        ? Message.WentBack()
                        : Message.Skipped(),
                ),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
