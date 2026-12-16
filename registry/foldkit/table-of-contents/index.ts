import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'foldkit';
import type { HtmlBuilder } from 'foldkit/html';
import { defineSilentMount } from '../silent-mount';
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
} from '../../shared/table-of-contents/model';
export interface Props<Message> extends TableOfContentsProps<Message> {}

const Changed = Schema.TaggedStruct('TableOfContentsChanged', { id: Schema.NullOr(Schema.String) });
const attach = (element: Element, change?: (id: string | null) => void) =>
  Effect.acquireRelease(
    Effect.sync(() =>
      element instanceof HTMLElement ? mountTableOfContents(element, change) : () => {},
    ),
    (cleanup) => Effect.sync(cleanup),
  );
export const Interactive = Mount.defineStream('TableOfContents.Track', {
  messages: [Changed],
  execute: ({ element }) =>
    Stream.callback<typeof Changed.Type>((queue) =>
      attach(element, (id) => Queue.offerUnsafe(queue, { _tag: 'TableOfContentsChanged', id })),
    ),
});
const Silent = defineSilentMount('TableOfContents.Rail', {
  execute: ({ element }) => attach(element).pipe(Effect.andThen(Effect.never)),
});

export function view<Message>(props: Props<Message>, h: HtmlBuilder<Message>) {
  if (!props.items.length) return null;
  const attrs = (values: Record<string, string>) =>
    Object.entries(values).map(([key, value]) => h.Attribute(key, value));
  const slot = (name: string) => h.DataAttribute('slot', 'table-of-contents-' + name);
  const change = props.onActiveChange;
  return h.nav(
    [
      ...attrs(attributes(props)),
      h.Class(railClass(props.className)),
      change
        ? h.OnMount(Mount.mapMessage(Interactive(), ({ id }) => change(id)))
        : h.OnMount(Silent()),
    ],
    [
      h.div(
        [slot('panel')],
        [
          h.div(
            [slot('surface'), h.Class('bg-surface-3 shadow-surface-3'), h.AriaHidden(true)],
            [],
          ),
          h.div(
            [slot('list')],
            [
              h.ul(
                [],
                props.items.map((item, i) =>
                  h.li(
                    [h.Key(item.id)],
                    [
                      h.a(attrs(linkAttributes(props, item, i)), [
                        h.span([slot('bar'), h.AriaHidden(true)], []),
                        h.span(
                          [slot('label')],
                          [
                            h.span([slot('text')], [item.label]),
                            h.span([h.AriaHidden(true)], [item.label]),
                          ],
                        ),
                      ]),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    ],
  );
}
