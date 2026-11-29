import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'foldkit';
import { mountBreadcrumb } from '../../shared/breadcrumb/behaviour';
import { Message } from './state';

export const Mounted = Mount.defineStream('Breadcrumb.Layout', {
  messages: [Message.Measured, Message.LabelMeasured],
  execute: ({ element }) =>
    Stream.callback<typeof Message.Measured.Type | typeof Message.LabelMeasured.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          if (!(element instanceof HTMLElement)) return () => {};
          return mountBreadcrumb(element, (event) =>
            Queue.offerUnsafe(
              queue,
              event._tag === 'Measured'
                ? Message.Measured({
                    widths: event.widths,
                    available: event.available,
                    ellipsis: event.ellipsis,
                  })
                : Message.LabelMeasured({ key: event.key, cut: event.cut }),
            ),
          );
        }),
        (dispose) => Effect.sync(dispose),
      ),
    ),
});

export { mountBreadcrumb } from '../../shared/breadcrumb/behaviour';
