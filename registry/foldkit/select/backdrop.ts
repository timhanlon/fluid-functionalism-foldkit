// Foldkit's Mount for the open Select's backdrop: the trigger it covers keeps
// its hover fill under the pointer, as upstream's uncovered trigger does.
import { Effect } from 'effect';
import { defineSilentMount } from '../silent-mount';
import { mountBackdropHover } from '../../shared/select/behaviour';

export const BackdropHover = defineSilentMount('Select.BackdropHover', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => mountBackdropHover(element)),
      (dispose) => Effect.sync(dispose),
    ).pipe(Effect.andThen(Effect.never)),
});
