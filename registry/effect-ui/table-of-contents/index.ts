import { Mount } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Effect, Queue, Stream } from 'effect';
import { domMount } from '../dom-mount';
import { mountTableOfContents } from '../../shared/table-of-contents/behaviour';
import {
  railClass,
  attributes,
  linkAttributes,
  type TableOfContentsProps,
} from '../../shared/table-of-contents/model';
export {
  readHeadings,
  observeHeadings,
  type TableOfContentsItem,
  type TableOfContentsProps,
} from '../../shared/table-of-contents/model';

const Silent = domMount('TableOfContentsRail', mountTableOfContents);
const Interactive = Mount.makeStream('TableOfContentsTrack', { args: {} }, (root: HTMLElement) =>
  Stream.callback<string | null>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => mountTableOfContents(root, (id) => Queue.offerUnsafe(queue, id))),
      (cleanup) => Effect.sync(cleanup),
    ),
  ),
);
export function TableOfContents<Msg>(h: Html.H<Msg>, props: TableOfContentsProps<Msg>) {
  if (!props.items.length) return null;
  const change = props.onActiveChange;
  const nav = h.nav.attrs(attributes(props)).class(railClass(props.className));
  return (
    change ? nav.onMount(Interactive({}).pipe(Mount.map(change))) : nav.onMount(Silent({}))
  ).children(
    h.div
      .attr('data-slot', 'table-of-contents-panel')
      .children(
        h.div
          .attr('data-slot', 'table-of-contents-surface')
          .class('bg-surface-3 shadow-surface-3')
          .attr('aria-hidden', 'true')
          .children(),
        h.div
          .attr('data-slot', 'table-of-contents-list')
          .children(
            h.ul.children(
              props.items.map((item, i) =>
                h.li
                  .key(item.id)
                  .children(
                    h.a
                      .attrs(linkAttributes(props, item, i))
                      .children(
                        h.span
                          .attr('data-slot', 'table-of-contents-bar')
                          .attr('aria-hidden', 'true')
                          .children(),
                        h.span
                          .attr('data-slot', 'table-of-contents-label')
                          .children(
                            h.span.attr('data-slot', 'table-of-contents-text').children(item.label),
                            h.span.attr('aria-hidden', 'true').children(item.label),
                          ),
                      ),
                  ),
              ),
            ),
          ),
      ),
  );
}
