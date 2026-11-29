import { defineSilentMount } from '../silent-mount';
import { Effect } from 'effect';
import { mountThumbnail } from '../../shared/file-thumbnail/behaviour';
export { mountThumbnail, type Host } from '../../shared/file-thumbnail/behaviour';
export const Mounted = defineSilentMount('FileThumbnail.Preview', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => mountThumbnail(element)),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
