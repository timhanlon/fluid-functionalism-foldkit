import { Effect, Schema, Stream, Queue } from 'effect';
import { defineMessageUnion } from 'foldkit/message';
import { Mount } from 'foldkit';
import { mountSwitch } from '../../shared/switch/drag';

const Message = defineMessageUnion({ Dragged: { checked: Schema.Boolean } });

export const Mounted = Mount.defineStream('Switch.Mount', {
  messages: [Message.Dragged],
  execute: ({ element }) =>
    Stream.callback<typeof Message.Dragged.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountSwitch(element, (checked) => {
                Queue.offerUnsafe(queue, Message.Dragged({ checked }));
              })
            : () => {},
        ),
        (dispose) => Effect.sync(dispose),
      ).pipe(Effect.andThen(Effect.never)),
    ),
});
