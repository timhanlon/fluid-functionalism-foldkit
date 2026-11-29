import { Effect, Option, Queue, Stream } from 'effect';
import { Mount } from 'foldkit';
import { Message } from './state';
import {
  mountInteractions as mountBehaviour,
  type CalendarEvent,
} from '../../shared/calendar/behaviour';
export { requiredWidth } from '../../shared/calendar/behaviour';

const toMessage = (event: CalendarEvent): InteractionMessage => {
  switch (event._tag) {
    case 'Hovered':
      return Message.Hovered({ date: Option.fromNullishOr(event.date) });
    case 'Focused':
      return Message.Focused({ date: event.date, keyboard: event.keyboard });
    case 'Left':
      return Message.Left();
    case 'PointerInput':
      return Message.PointerInput();
    case 'LayoutChanged':
      return Message.LayoutChanged({ layout: event.layout });
    case 'Cancel':
      return Message.Cancel();
  }
};
export const Mounted = Mount.defineStream('Calendar.Interactions', {
  messages: [
    Message.Hovered,
    Message.Focused,
    Message.Left,
    Message.PointerInput,
    Message.LayoutChanged,
    Message.Cancel,
  ],
  execute: ({ element }) =>
    Stream.callback<InteractionMessage>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          return element instanceof HTMLElement
            ? mountInteractions(element, (message) => Queue.offerUnsafe(queue, message))
            : () => {};
        }),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
type InteractionMessage = Extract<
  Message,
  {
    _tag: 'Hovered' | 'Focused' | 'Left' | 'PointerInput' | 'LayoutChanged' | 'Cancel';
  }
>;

/** The calendar's DOM behaviour, reporting Foldkit messages. */
export const mountInteractions = (root: HTMLElement, send: (message: InteractionMessage) => void) =>
  mountBehaviour(root, (event) => send(toMessage(event)));
