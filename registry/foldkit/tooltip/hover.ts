import { Mount } from 'foldkit';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Tooltip as Primitive } from '@foldkit/ui';
import { Message } from './state';

/** Let the pointer cross the gap from the trigger to an interactive bubble. */
export const HoverBridge = Mount.defineStream('Tooltip.HoverBridge', {
  args: { panelId: Schema.String },
  messages: [Message.PrimitiveMessage],
  execute: ({ element, panelId }) =>
    Stream.callback<typeof Message.PrimitiveMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const document = element.ownerDocument;
          const view = document.defaultView;
          if (!view) return () => {};
          let inside = false;
          let timer = 0;
          const move = (event: PointerEvent) => {
            if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
            const panel = document.getElementById(panelId);
            const target = event.target;
            if (element.contains(target) || panel?.contains(target)) {
              inside = true;
              view.clearTimeout(timer);
            } else if (inside) {
              inside = false;
              timer = view.setTimeout(
                () => {
                  Queue.offerUnsafe(
                    queue,
                    Message.PrimitiveMessage({ message: Primitive.Message.LeftTrigger() }),
                  );
                },
                panel?.getAttribute('data-closing') === 'false' ? 160 : 0,
              );
            }
          };
          document.addEventListener('pointermove', move, true);
          return () => {
            document.removeEventListener('pointermove', move, true);
            view.clearTimeout(timer);
          };
        }),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
