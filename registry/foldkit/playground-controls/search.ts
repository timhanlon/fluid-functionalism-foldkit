import * as playStyle from '../../shared/playground-controls/classes';
import { defineSilentMountWithArgs } from '../silent-mount';
import { Effect, Option, Queue, Schema, Stream } from 'effect';
import { Command, Dom, Mount, type Update } from 'foldkit';
import { defineMessageUnion } from 'foldkit/message';
import type { HtmlBuilder } from 'foldkit/html';
import * as Input from '../input';
import { mountPlaygroundSearch } from '../../shared/playground-controls/behaviour';
import * as KeyCap from '../key-cap';
import { icon } from '../icons';

export const Model = Schema.Struct({
  query: Schema.String,
  total: Schema.Number,
  shown: Schema.Number,
});
export type Model = typeof Model.Type;
export const init = (): Model => ({ query: '', total: 0, shown: 0 });
export const Message = defineMessageUnion({
  Changed: { query: Schema.String },
  Cleared: { id: Schema.String },
  Focused: {},
  CountsObserved: { query: Schema.String, total: Schema.Number, shown: Schema.Number },
});
export type Message = typeof Message.Type;
export const Focus = Command.define('Playground.Search.Focus', {
  args: { id: Schema.String },
  messages: [Message.Focused],
  execute: ({ id }) =>
    Dom.focus(`#${CSS.escape(id)}`).pipe(
      Effect.catch(() => Effect.void),
      Effect.as(Message.Focused()),
    ),
});
export function update(model: Model, message: Message): Update.Return<Model, Message> {
  switch (message._tag) {
    case 'Changed':
      return { model: { ...model, query: message.query } };
    case 'Cleared':
      return { model: { ...model, query: '' }, commands: [Focus({ id: message.id })] };
    case 'Focused':
      return { model };
    case 'CountsObserved':
      return message.query !== model.query ||
        (message.total === model.total && message.shown === model.shown)
        ? { model }
        : { model: { ...model, total: message.total, shown: message.shown } };
  }
}

export const Filter = Mount.defineStream('Playground.Search.Filter', {
  args: {},
  messages: [Message.CountsObserved],
  execute: ({ element }) =>
    Stream.callback<typeof Message.CountsObserved.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountPlaygroundSearch(element, (query, total, shown) =>
                Queue.offerUnsafe(queue, Message.CountsObserved({ query, total, shown })),
              )
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
export const FocusMenu = defineSilentMountWithArgs('Playground.Search.MenuFocus', {
  args: { id: Schema.String },
  execute: ({ id }) =>
    Effect.sync(() => document.getElementById(id)?.focus({ preventScroll: true })).pipe(
      Effect.andThen(Effect.never),
    ),
});

export interface Props<P> {
  readonly model: Model;
  readonly toMessage: (message: Message) => P;
}
export function view<P>(props: Props<P>, id: string, icons: string, h: HtmlBuilder<P>) {
  const send = props.toMessage;
  return h.div(
    [h.Class(playStyle.search), h.Hidden(props.model.total < 8)],
    [
      icon('search', icons, h, { className: 'size-4 shrink-0 [stroke-width:1.5]' }),
      Input.view(
        {
          id,
          value: props.model.query,
          onInput: (query) => send(Message.Changed({ query })),
          placeholder: 'Search',
          ariaLabel: "Search the playground's options",
          autoComplete: 'off',
          attributes: [
            h.DataAttribute('play-search', ''),
            h.Attribute('aria-keyshortcuts', '/'),
            h.Attribute('inputmode', 'search'),
            h.Attribute('enterkeyhint', 'search'),
            h.Attribute('spellcheck', 'false'),
            h.OnKeyDownPreventDefault((key) =>
              key === 'Escape' && props.model.query
                ? Option.some(send(Message.Cleared({ id })))
                : Option.none(),
            ),
          ],
        },
        h,
      ),
      props.model.query
        ? h.button(
            [
              h.Type('button'),
              h.Class(playStyle.searchClear),
              h.AriaLabel('Clear the search'),
              h.OnClick(send(Message.Cleared({ id }))),
            ],
            [icon('x', icons, h, { className: 'size-4 [stroke-width:1.5]' })],
          )
        : KeyCap.view(
            {
              children: ['/'],
              className: 'mr-2 shrink-0 pointer-coarse:hidden',
              attributes: [h.AriaHidden(true)],
            },
            h,
          ),
    ],
  );
}
