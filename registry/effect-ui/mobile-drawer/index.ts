import { Mount, type View } from '@effect/ui';
import { type Html } from '@effect/ui/html';
import { Effect, Queue, Schema, Stream } from 'effect';
import { cn } from '../../../src/lib/utils';
import { mountMobileDrawer } from '../../shared/mobile-drawer/behaviour';
import { overlayClass, panelClass, type DrawerOptions } from '../../shared/mobile-drawer/classes';

export { exitDurationMs } from '../../shared/mobile-drawer/classes';

const Mounted = Mount.makeStream(
  'MobileDrawerPanel',
  { args: { triggerId: Schema.String } },
  (panel: HTMLElement, { triggerId }) =>
    Stream.callback<void>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          mountMobileDrawer(panel, triggerId, () => Queue.offerUnsafe(queue, undefined)),
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
);

export function MobileDrawer<Msg, Children extends View.Input<Msg, any>>(
  h: Html.H<Msg>,
  {
    open,
    closing = false,
    label = 'Navigation',
    triggerId = '',
    substrate = 1,
    className,
    scrimClassName,
    onClose,
    children,
  }: DrawerOptions & { readonly onClose: Msg; readonly children: Children },
) {
  if (!open && !closing) return null;
  return h.div
    .key('drawer')
    .class(cn(overlayClass, scrimClassName))
    .children(
      h.div
        .attrs({
          'data-slot': 'mobile-drawer',
          role: 'dialog',
          'aria-label': label,
          'aria-modal': 'true',
          'data-closing': String(closing),
          tabindex: '-1',
        })
        .class(cn(panelClass(substrate), className))
        .onMount(Mounted({ triggerId }).pipe(Mount.map(() => onClose)))
        .children(children),
    );
}
