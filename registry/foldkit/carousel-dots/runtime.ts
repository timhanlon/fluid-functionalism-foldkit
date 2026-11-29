import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'foldkit';
import { mountCarouselDots } from '../../shared/carousel-dots/behaviour';
export const Advanced = Schema.TaggedStruct('Advanced', { value: Schema.Number });
export const Mounted = Mount.defineStream('CarouselDots.Visuals', {
  messages: [Advanced],
  execute: ({ element }) =>
    Stream.callback<typeof Advanced.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountCarouselDots(element, (value) =>
                Queue.offerUnsafe(queue, { _tag: 'Advanced', value }),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
