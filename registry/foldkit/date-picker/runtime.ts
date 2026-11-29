import { defineSilentMount } from '../silent-mount';
import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'foldkit';
import {
  mountDatePanel,
  mountField as mountFieldBehaviour,
  type FieldEvent,
} from '../../shared/date-picker/behaviour';
import { Message } from './state';
export const Mounted = Mount.defineStream('DatePicker.Field', {
  messages: [
    Message.Ready,
    Message.ClearObserved,
    Message.Acknowledged,
    Message.Viewport,
    Message.SyncOpen,
    Message.Clock,
    Message.RowsChanged,
    Message.TimeModeChanged,
    Message.DateTextBlurred,
    Message.DateTextFocused,
  ],
  execute: ({ element }) =>
    Stream.callback<
      Extract<
        Message,
        {
          _tag:
            | 'Acknowledged'
            | 'Viewport'
            | 'SyncOpen'
            | 'Clock'
            | 'RowsChanged'
            | 'TimeModeChanged'
            | 'Ready'
            | 'ClearObserved'
            | 'DateTextBlurred'
            | 'DateTextFocused';
        }
      >
    >((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          return element instanceof HTMLElement
            ? mountField(element, (message) => Queue.offerUnsafe(queue, message))
            : () => {};
        }),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
type FieldMessage = Extract<
  Message,
  {
    _tag:
      | 'Acknowledged'
      | 'Viewport'
      | 'SyncOpen'
      | 'Clock'
      | 'RowsChanged'
      | 'TimeModeChanged'
      | 'Ready'
      | 'ClearObserved'
      | 'DateTextBlurred'
      | 'DateTextFocused';
  }
>;
const toMessage = (event: FieldEvent): FieldMessage => {
  switch (event._tag) {
    case 'Ready':
      return Message.Ready();
    case 'ClearObserved':
      return Message.ClearObserved({ show: event.show });
    case 'Acknowledged':
      return Message.Acknowledged({ generation: event.generation });
    case 'Viewport':
      return Message.Viewport({ width: event.width });
    case 'SyncOpen':
      return Message.SyncOpen({ open: event.open });
    case 'Clock':
      return Message.Clock({ minutes: event.minutes });
    case 'RowsChanged':
      return Message.RowsChanged({ twoRows: event.twoRows });
    case 'TimeModeChanged':
      return Message.TimeModeChanged({ mode: event.mode });
    case 'DateTextBlurred':
      return Message.DateTextBlurred();
    case 'DateTextFocused':
      return Message.DateTextFocused();
  }
};
/** The field's DOM behaviour, reporting Foldkit messages. */
export const mountField = (root: HTMLElement, send: (message: FieldMessage) => void) =>
  mountFieldBehaviour(root, (event) => send(toMessage(event)));
export const PanelMounted = defineSilentMount('DatePicker.Panel', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => (element instanceof HTMLElement ? mountDatePanel(element) : () => {})),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
