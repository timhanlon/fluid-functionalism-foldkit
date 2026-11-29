import { Effect } from 'effect';
import { Mount } from 'foldkit';
import { Message } from './state';
import { mountAccordion } from '../../shared/accordion/behaviour';

export const AccordionRuntime = Mount.define('Accordion.Runtime', {
  messages: [Message.Noop],
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => (element instanceof HTMLElement ? mountAccordion(element) : () => {})),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.as(Message.Noop())),
});
