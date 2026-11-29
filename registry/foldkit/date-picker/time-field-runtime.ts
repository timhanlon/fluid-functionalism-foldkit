import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'foldkit';
import { anchorSetup } from '@foldkit/ui/anchor';
import { mountTimeInput, mountTimeList } from '../../shared/date-picker/behaviour';
export { mountTimeList } from '../../shared/date-picker/behaviour';
import { Message } from './time-field-model';
import * as Edit from '../../shared/date-picker/time-field-state';
export const Anchored = Mount.define('DatePicker.TimeAnchor', {
  args: { anchorId: Schema.String },
  messages: [Message.Noop],
  execute: ({ element, anchorId }) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        anchorSetup(element, {
          buttonId: anchorId,
          anchor: { placement: 'bottom-start', gap: 6, padding: 8, portal: true },
          interceptTab: false,
          focusAfterPosition: false,
        }),
      ),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.as(Message.Noop())),
});
export const FieldMounted = Mount.defineStream('DatePicker.TimeInput', {
  args: { listId: Schema.String },
  messages: [Message.Edit],
  execute: ({ element, listId }) =>
    Stream.callback<typeof Message.Edit.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountTimeInput(element, listId, (insideList) =>
                Queue.offerUnsafe(queue, Message.Edit({ message: Edit.make.Blurred(insideList) })),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
export const ListMounted = Mount.defineStream('DatePicker.TimeSlots', {
  args: { anchorId: Schema.String },
  messages: [Message.Edit],
  execute: ({ element, anchorId }) =>
    Stream.callback<typeof Message.Edit.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountTimeList(element, anchorId, (message) =>
                Queue.offerUnsafe(queue, Message.Edit({ message })),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
