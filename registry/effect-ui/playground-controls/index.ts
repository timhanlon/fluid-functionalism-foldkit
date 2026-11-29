import * as playStyle from '../../shared/playground-controls/classes';
import { Command, Component, Mount, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Button } from '../button';
import { Icon } from '../icons';
import { Input } from '../input';
import { KeyCap } from '../key-cap';
import { path, svg } from '../svg';
import {
  mountPlaygroundControls,
  mountPlaygroundSearch,
} from '../../shared/playground-controls/behaviour';

/** Whether the playground sits in the side rail (wide screens) or inline. */
export const ObservePlacement = Mount.makeStream('ObservePlacement', { args: {} }, () =>
  Stream.callback<boolean>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const query = matchMedia('(min-width:1280px)');
        const sync = () => Queue.offerUnsafe(queue, query.matches);
        sync();
        query.addEventListener('change', sync);
        return () => query.removeEventListener('change', sync);
      }),
      (cleanup) => Effect.sync(cleanup),
    ),
  ),
);

type Counts = { readonly query: string; readonly total: number; readonly shown: number };

/** The panel's hover fill and rail visibility, its search filter and `/`
 * shortcut, and in the menu placement, focus on the search. One mount, as
 * an element takes one. */
export const RunPlayground = Mount.makeStream(
  'RunPlayground',
  {
    args: {
      previewId: Schema.String,
      observePreview: Schema.Boolean,
      search: Schema.Boolean,
      focusSearch: Schema.NullOr(Schema.String),
    },
  },
  (root: HTMLElement, { previewId, observePreview, search, focusSearch }) =>
    Stream.callback<Counts>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const controls = mountPlaygroundControls(root, { previewId, observePreview });
          const filter = search
            ? mountPlaygroundSearch(root, (query, total, shown) =>
                Queue.offerUnsafe(queue, { query, total, shown }),
              )
            : () => {};
          if (focusSearch) document.getElementById(focusSearch)?.focus({ preventScroll: true });
          return () => {
            filter();
            controls();
          };
        }),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
);

export const PlaygroundControlsProps = Schema.Struct({
  title: Schema.optional(Schema.String),
  previewId: Schema.String,
  placement: Schema.Literals(['inline', 'rail', 'menu']),
  radius: Schema.optional(Schema.Literals(['rounded', 'pill', 'sharp'])),
  icons: Schema.optional(Schema.String),
  /** Offer the search once there are eight or more rows. */
  searchable: Schema.optional(Schema.Boolean),
});
export type PlaygroundControlsProps = typeof PlaygroundControlsProps.Type;

export const PlaygroundControlsMessage = UiSchema.TaggedEnum({
  UpdatedQuery: { query: Schema.String },
  ClearedSearch: {},
  CountedRows: { query: Schema.String, total: Schema.Number, shown: Schema.Number },
  ClickedShuffle: {},
});
type PlaygroundControlsMessage = typeof PlaygroundControlsMessage.Type;
export const PlaygroundControlsEvents = UiSchema.TaggedEnum({ RequestedShuffle: {} });

/** Returns focus to the search after clearing it. */
export const FocusSearch = Command.make('FocusSearch', { args: { id: Schema.String } }, ({ id }) =>
  Effect.sync(() => {
    if (typeof document !== 'undefined') document.getElementById(id)?.focus();
    return Component.noop;
  }),
);

const searchId = (props: PlaygroundControlsProps) => `${props.previewId}-${props.placement}-search`;

/** A docs playground's controls panel: a heading with Shuffle, an optional
 * search that filters the rows, and the rows the page passes in `rows`. */
export const PlaygroundControls = Html.component({
  name: 'PlaygroundControls',
  props: PlaygroundControlsProps,
  model: Schema.Struct({ query: Schema.String, total: Schema.Number, shown: Schema.Number }),
  message: PlaygroundControlsMessage,
  events: PlaygroundControlsEvents,
  slots: ['rows'],
}).make({
  init: () => ({ query: '', total: 0, shown: 0 }),
  update: ($, message) =>
    PlaygroundControlsMessage.match(message, {
      UpdatedQuery: ({ query }) => $.evolve({ query }),
      ClearedSearch: () => $.evolve({ query: '' }).run(FocusSearch.make({ id: searchId($.props) })),
      CountedRows: ({ query, total, shown }) =>
        query !== $.model.query || (total === $.model.total && shown === $.model.shown)
          ? $.model
          : $.evolve({ total, shown }),
      ClickedShuffle: () => $.emit(PlaygroundControlsEvents.RequestedShuffle()),
    }),
  view: (h, model) => {
    const props = h.props;
    type Msg = PlaygroundControlsMessage;
    const M = PlaygroundControlsMessage;
    const search = props.searchable === true;
    const id = searchId(props);
    const icons = props.icons ?? 'Untitled UI';
    const searchView = () =>
      h.div
        .key('search')
        .class(playStyle.search)
        .attr('hidden', model.total < 8 ? '' : undefined)
        .children(
          Icon<Msg>('search', icons, { className: 'size-4 shrink-0 [stroke-width:1.5]' }),
          Input(h, {
            id,
            value: model.query,
            onInput: (query) => M.UpdatedQuery({ query }),
            placeholder: 'Search',
            ariaLabel: "Search the playground's options",
            autoComplete: 'off',
          })
            .attrs({
              'data-play-search': '',
              'aria-keyshortcuts': '/',
              inputmode: 'search',
              enterkeyhint: 'search',
              spellcheck: 'false',
            })
            .on(
              'keydown',
              ({ key }: { readonly key: string }) =>
                key === 'Escape' && model.query ? M.ClearedSearch() : undefined,
              {
                preventDefault: true,
              },
            ),
          model.query
            ? h.button
                .key('clear')
                .class(playStyle.searchClear)
                .attrs({ type: 'button', 'aria-label': 'Clear the search' })
                .on('click', M.ClearedSearch())
                .children(Icon<Msg>('x', icons, { className: 'size-4 [stroke-width:1.5]' }))
            : KeyCap(h, '/', { className: 'mr-2 shrink-0 pointer-coarse:hidden' })
                .key('key')
                .attr('aria-hidden', 'true'),
        );
    return h.div
      .attr('data-slot', 'playground-controls')
      .class(playStyle.panel)
      .attrs({
        'data-radius': props.radius ?? 'rounded',
        'data-shown': 'true',
        'data-placement': props.placement,
        'data-searchable': String(search && model.total >= 8),
        'data-search-empty': String(search && model.shown === 0),
        'data-search-query': search ? model.query : '',
      })
      .onMount(
        RunPlayground({
          previewId: props.previewId,
          observePreview: props.placement === 'rail',
          search,
          focusSearch: search && props.placement === 'menu' && model.total >= 8 ? id : null,
        }).pipe(Mount.map((counts) => M.CountedRows(counts))),
      )
      .children(
        h.div.class(playStyle.heading).children(
          h.h2(props.title ?? 'Playground variant'),
          Button(h, {
            children: [KeyCap(h, 'X').attr('aria-hidden', 'true')],
            variant: 'ghost',
            className: playStyle.shuffle,
            radius: props.radius,
            label: 'Shuffle the playground',
            onPress: M.ClickedShuffle(),
            trailingIcon: svg<Msg>()
              .attrs({
                viewBox: '0 0 24 24',
                fill: 'none',
                stroke: 'currentColor',
                'stroke-width': '1.5',
                'stroke-linecap': 'round',
                'stroke-linejoin': 'round',
                'aria-hidden': 'true',
              })
              .children(
                path<Msg>().attr(
                  'd',
                  'm18 14 4 4-4 4m0-20 4 4-4 4M2 18h2.5a6 6 0 0 0 5-2.7l5-7.6A6 6 0 0 1 19.5 5H22M2 6h2.5a6 6 0 0 1 5 2.7l5 7.6a6 6 0 0 0 5 2.7H22',
                ),
              ),
          }).attr('aria-keyshortcuts', 'X'),
        ),
        h.div.class(playStyle.hairline).attr('aria-hidden', 'true'),
        search ? searchView() : null,
        h.div
          .key('rows')
          .attr('data-slot', 'playground-rows')
          .class(playStyle.rows)
          .children(h.slots.rows),
        search
          ? h.p
              .key('no-matches')
              .attr('data-slot', 'playground-no-matches')
              .class(playStyle.noMatches)
              .attrs({
                role: 'status',
                hidden: model.total < 8 || model.shown !== 0 ? '' : undefined,
              })
              .children('No option matches.')
          : null,
      );
  },
});
