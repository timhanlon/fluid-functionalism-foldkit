import { Effect, Stream, Queue } from 'effect';
import { Message } from './state';
import { Mount } from 'foldkit';
import { mountSliderVisuals } from '../../shared/slider/behaviour';

export const Mounted = Mount.defineStream('Slider.Visuals', {
  messages: [Message.HoveredValue, Message.LeftHover],
  execute: ({ element }) =>
    Stream.callback<typeof Message.HoveredValue.Type | typeof Message.LeftHover.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountSliderVisuals(element, {
                hovered: (value) => Queue.offerUnsafe(queue, Message.HoveredValue({ value })),
                left: () => Queue.offerUnsafe(queue, Message.LeftHover()),
              })
            : () => {},
        ),
        (dispose) => Effect.sync(dispose),
      ).pipe(Effect.andThen(Effect.never)),
    ),
});
