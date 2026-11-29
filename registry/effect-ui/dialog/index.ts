import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Dialog as KitDialog, type ButtonElement } from '@effect/ui-kit';
import { Button, type Variant } from '../button';
import { Icon } from '../icons';
import '../../shared/dialog/styles.css';

type DialogParts = Parameters<Parameters<typeof KitDialog>[1]['view']>[0];

export interface DialogProps<Msg, R = never> {
  readonly key?: string;
  /** The caller owns this, from `onRequestOpen` and `onRequestClose`. */
  readonly open: boolean;
  readonly onRequestOpen: Msg;
  readonly onRequestClose: Msg;
  readonly title: string;
  readonly description?: string;
  readonly triggerLabel?: string;
  readonly triggerSize?: 'default' | 'compact';
  readonly triggerVariant?: Variant;
  readonly hideTrigger?: boolean;
  readonly width?: 'sm' | 'lg' | 'xl';
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly icons?: string;
  readonly position?: 'center' | 'top';
  readonly surfaceLevel?: number;
  readonly showCloseButton?: boolean;
  readonly hideHeader?: boolean;
  readonly className?: string;
  /** Draws the trigger on the dialog's trigger builder. */
  readonly trigger?: (element: ButtonElement<Msg>) => View.Content<Msg>;
  /** The body and footer get the dialog's parts, such as `close`. */
  readonly content?: (dialog: DialogParts) => View.Content<Msg, R>;
  readonly footer?: (dialog: DialogParts) => View.Content<Msg, R>;
}

/** A modal Fluid dialog. Focus, dismissal, the top layer and the exit
 * transition belong to the kit Dialog. */
export function Dialog<Msg, R = never>(h: Html.H<Msg>, props: DialogProps<Msg, R>) {
  return KitDialog(h, {
    key: props.key,
    props: { open: props.open },
    onEmit: {
      RequestedOpen: () => props.onRequestOpen,
      RequestedClose: () => props.onRequestClose,
      Settled: () => undefined,
    },
    view: (dialog) => {
      const trigger = props.hideTrigger
        ? null
        : props.trigger
          ? props.trigger(dialog.trigger(h.button))
          : Button(h, {
              element: dialog.trigger(h.button),
              children: props.triggerLabel ?? 'Open dialog',
              variant: props.triggerVariant ?? 'tertiary',
              size: props.triggerSize ?? props.size,
              radius: props.radius,
            });
      const portal = dialog.portal(h.dialog.class('ff-dialog'));
      return h.div.class('ff-dialog-root').children(
        trigger,
        h.div.class('ff-dialog-portal').children(
          portal
            ? portal.children(
                dialog.backdrop(h.div.class('ff-dialog-backdrop')) ?? null,
                dialog
                  .popup(
                    h.div.class('ff-dialog-panel', props.className).attrs({
                      tabindex: '-1',
                      'data-width': props.width ?? 'sm',
                      'data-size': props.size ?? 'default',
                      'data-radius': props.radius ?? 'rounded',
                      'data-position': props.position ?? 'center',
                      'data-surface-level': String(
                        Math.min(8, Math.max(1, Math.round(props.surfaceLevel ?? 5))),
                      ),
                    }),
                  )
                  .children(
                    h.div
                      .class('ff-dialog-header', props.hideHeader && 'ff-dialog-header-hidden')
                      .children(
                        dialog.title(h.h2.class('ff-dialog-title')).children(props.title),
                        props.description
                          ? dialog
                              .description(h.p.class('ff-dialog-description'))
                              .children(props.description)
                          : null,
                      ),
                    props.content?.(dialog) ?? null,
                    props.footer
                      ? h.div.class('ff-dialog-footer').children(props.footer(dialog))
                      : null,
                    props.showCloseButton !== false
                      ? Button(h, {
                          element: dialog.close(h.button),
                          children: Icon<Msg>('x', props.icons),
                          label: 'Close',
                          variant: 'ghost',
                          size: 'icon-compact',
                          radius: props.radius,
                          className: 'ff-dialog-close',
                        })
                      : null,
                  ),
              )
            : null,
        ),
      );
    },
  });
}
