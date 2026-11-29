import { defineSilentMount } from '../silent-mount';
import { Effect } from 'effect';
import { mountHighlight, mountReaderIntent } from '../../shared/code-block/behaviour';
export const Mounted = defineSilentMount('CodeBlock.Highlight', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => (element instanceof HTMLElement ? mountHighlight(element) : () => {})),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});

/** Reader intent starts loading on the whole preview header, matching the
 * reference's pointer/focus warm-up without loading Shiki with every preview. */
export const Wanted = defineSilentMount('CodeBlock.ReaderIntent', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => mountReaderIntent(element)),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
