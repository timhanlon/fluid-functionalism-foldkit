import { defineSilentMount } from '../silent-mount';
import { Effect } from 'effect';
import { mountThinkingPanel } from '../../shared/thinking-steps/collapse';
/** The panel persists to keep aria-controls valid, and hides only after its
 * closing spring settles. offsetHeight stays correct under scaled ancestors. */
export const PanelMounted = defineSilentMount('ThinkingSteps.Collapse', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => (element instanceof HTMLElement ? mountThinkingPanel(element) : () => {})),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
