import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'foldkit';
import { type Html, type HtmlBuilder } from 'foldkit/html';
import { cn } from '../../../src/lib/utils';
import { mountMobileDrawer } from '../../shared/mobile-drawer/behaviour';
import { overlayClass, panelClass, type DrawerOptions } from '../../shared/mobile-drawer/classes';

const Closed = Schema.TaggedStruct('MobileDrawerClosed', {});
export { exitDurationMs } from '../../shared/mobile-drawer/classes';

const Mounted = Mount.defineStream('MobileDrawer.Panel', {
  args: { triggerId: Schema.String },
  messages: [Closed],
  execute: ({ element, triggerId }) =>
    Stream.callback<typeof Closed.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountMobileDrawer(element, triggerId, () =>
                Queue.offerUnsafe(queue, { _tag: 'MobileDrawerClosed' }),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});

export function mobileDrawer<Msg>(
  h: HtmlBuilder<Msg>,
  {
    open,
    closing = false,
    label = 'Navigation',
    triggerId = '',
    substrate = 1,
    className,
    scrimClassName,
    onClose,
    onPanelClick,
    children,
  }: DrawerOptions & {
    readonly onClose: Msg;
    readonly onPanelClick?: Msg;
    readonly children: readonly Html[];
  },
): Html {
  if (!open && !closing) return null;
  return h.div(
    [h.Class(cn(overlayClass, scrimClassName))],
    [
      h.div(
        [
          h.DataAttribute('slot', 'mobile-drawer'),
          h.Class(cn(panelClass(substrate), className)),
          h.Role('dialog'),
          h.AriaLabel(label),
          h.Attribute('aria-modal', 'true'),
          h.Attribute('data-closing', String(closing)),
          h.Tabindex(-1),
          h.OnMount(Mount.mapMessage(Mounted({ triggerId }), () => onClose)),
          ...(onPanelClick === undefined ? [] : [h.OnClick(onPanelClick, { propagation: 'Stop' })]),
        ],
        children,
      ),
    ],
  );
}
