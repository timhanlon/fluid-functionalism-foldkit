import * as playStyle from '../../shared/playground-controls/classes';
import * as KeyCap from '../key-cap';
import { defineSilentMountWithArgs } from '../silent-mount';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'foldkit';
import type { Html, HtmlBuilder } from 'foldkit/html';
import { mountPlaygroundControls } from '../../shared/playground-controls/behaviour';
import * as Button from '../button';
import * as Search from './search';
export { Search };
const PlacementChanged = Schema.TaggedStruct('PlacementChanged', { isRail: Schema.Boolean });
export const PlacementObserved = Mount.defineStream('Playground.Placement', {
  messages: [PlacementChanged],
  execute: () =>
    Stream.callback<typeof PlacementChanged.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const query = matchMedia('(min-width:1280px)');
          const sync = () =>
            Queue.offerUnsafe(queue, { _tag: 'PlacementChanged', isRail: query.matches });
          sync();
          query.addEventListener('change', sync);
          return () => query.removeEventListener('change', sync);
        }),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});

const Mounted = defineSilentMountWithArgs('Playground.Controls', {
  args: { previewId: Schema.String, observePreview: Schema.Boolean },
  execute: ({ element, previewId, observePreview }) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        element instanceof HTMLElement && element.parentElement
          ? mountPlaygroundControls(element.parentElement, { previewId, observePreview })
          : () => {},
      ),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
export interface Props<Message> {
  readonly title?: string;
  readonly children: readonly Html[];
  readonly onShuffle: Message;
  readonly previewId: string;
  readonly placement: 'inline' | 'rail' | 'menu';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly icons?: string;
  readonly search?: Search.Props<Message>;
}
export function view<Message>(props: Props<Message>, h: HtmlBuilder<Message>): Html {
  return h.div(
    [
      h.DataAttribute('slot', 'playground-controls'),
      h.Class(playStyle.panel),
      h.DataAttribute('radius', props.radius ?? 'rounded'),
      h.DataAttribute('shown', 'true'),
      h.DataAttribute('placement', props.placement),
      h.DataAttribute('searchable', String((props.search?.model.total ?? 0) >= 8)),
      h.DataAttribute('search-empty', String(props.search?.model.shown === 0)),
      h.DataAttribute('search-query', props.search?.model.query ?? ''),
      ...(props.search && props.placement === 'menu' && props.search.model.total >= 8
        ? [h.OnMount(Search.FocusMenu({ id: `${props.previewId}-${props.placement}-search` }))]
        : []),
      ...(props.search
        ? [h.OnMount(Mount.mapMessage(Search.Filter({}), props.search.toMessage))]
        : []),
    ],
    [
      h.div(
        [h.Class(playStyle.heading)],
        [
          h.h2([], [props.title ?? 'Playground variant']),
          Button.view(
            {
              children: [KeyCap.view({ children: ['X'], attributes: [h.AriaHidden(true)] }, h)],
              variant: 'ghost',
              className: playStyle.shuffle,
              radius: props.radius,
              attributes: [h.Attribute('aria-keyshortcuts', 'X')],
              label: 'Shuffle the playground',
              onClick: props.onShuffle,
              trailingIcon: h.svg(
                [
                  h.ViewBox('0 0 24 24'),
                  h.Fill('none'),
                  h.Stroke('currentColor'),
                  h.StrokeWidth('1.5'),
                  h.StrokeLinecap('round'),
                  h.StrokeLinejoin('round'),
                  h.AriaHidden(true),
                ],
                [
                  h.path(
                    [
                      h.D(
                        'm18 14 4 4-4 4m0-20 4 4-4 4M2 18h2.5a6 6 0 0 0 5-2.7l5-7.6A6 6 0 0 1 19.5 5H22M2 6h2.5a6 6 0 0 1 5 2.7l5 7.6a6 6 0 0 0 5 2.7H22',
                      ),
                    ],
                    [],
                  ),
                ],
              ),
            },
            h,
          ),
        ],
      ),
      h.div([h.Class(playStyle.hairline), h.AriaHidden(true)], []),
      props.search
        ? Search.view(
            props.search,
            `${props.previewId}-${props.placement}-search`,
            props.icons ?? 'Untitled UI',
            h,
          )
        : null,
      h.div(
        [
          h.OnMount(
            Mounted({ previewId: props.previewId, observePreview: props.placement === 'rail' }),
          ),
          h.DataAttribute('slot', 'playground-rows'),
          h.Class(playStyle.rows),
        ],
        props.children,
      ),
      props.search
        ? h.p(
            [
              h.DataAttribute('slot', 'playground-no-matches'),
              h.Class(playStyle.noMatches),
              h.Role('status'),
              h.Hidden(props.search.model.total < 8 || props.search.model.shown !== 0),
            ],
            ['No option matches.'],
          )
        : null,
    ],
  );
}
