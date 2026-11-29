import { defineSilentMount } from '../silent-mount';
import { Effect } from 'effect';
import { mountPopup } from '../../shared/popup/behaviour';

/** Shared popup projection. The enclosing Foldkit UI primitive owns semantics,
 * positioning, portals, dismissal, keyboard navigation, and animation lifetime. */
export const Mounted = defineSilentMount('Popup.Visuals', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => (element instanceof HTMLElement ? mountPopup(element) : () => {})),
      (dispose) => Effect.sync(dispose),
    ).pipe(Effect.andThen(Effect.never)),
});

export { rowContent } from './row';
