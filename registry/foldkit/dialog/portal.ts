import { defineSilentMountWithArgs } from '../silent-mount';
import { Effect, Schema } from 'effect';

/** Closed dialogs retain their native node. Keep those shells out of the
 * anchor host, which a later popup must create after it isolates siblings. */
const DialogPortalWithArgs = defineSilentMountWithArgs('Dialog.Portal', {
  args: { container: Schema.optionalKey(Schema.String) },
  execute: ({ element, container }) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        if (!(element instanceof HTMLElement)) return () => {};
        const dialog = element.closest('dialog');
        const root = element.getRootNode();
        const destination = container
          ? (root instanceof ShadowRoot ? root : element.ownerDocument).getElementById(container)
          : null;
        const parent =
          destination && !element.contains(destination)
            ? destination
            : (dialog ?? (root instanceof ShadowRoot ? root : element.ownerDocument.body));
        let host = [...parent.children].find((child) =>
          child.hasAttribute('data-dialog-portal-root'),
        );
        if (!host) {
          host = element.ownerDocument.createElement('div');
          host.setAttribute('data-dialog-portal-root', '');
          if (dialog) parent.append(host);
          else parent.prepend(host);
        }
        const owner = host;
        owner.append(element);
        return () => {
          element.remove();
          if (!owner.hasChildNodes()) owner.remove();
        };
      }),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});

export const DialogPortal = (args: { readonly container?: string } = {}) =>
  DialogPortalWithArgs(args);
