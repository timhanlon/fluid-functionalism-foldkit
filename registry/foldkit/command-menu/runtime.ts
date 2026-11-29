import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'foldkit';
import { mountCommandMenu } from '../../shared/command-menu/behaviour';

import { Message } from './messages';
type RuntimeMessage = Extract<Message, { readonly _tag: 'Hovered' }>;

/** Visual projection only. The model owns the highlight; this draws the shared
 * fluid-hover fill on it, reports pointer hovers, keeps keyboard moves centred
 * in the viewport, and springs the panel to its rows' height. */
export const Mounted = Mount.defineStream('CommandMenu.Visuals', {
  messages: [Message.Hovered],
  execute: ({ element }) =>
    Stream.callback<RuntimeMessage>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountCommandMenu(element, (index) =>
                Queue.offerUnsafe(queue, Message.Hovered({ index })),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
