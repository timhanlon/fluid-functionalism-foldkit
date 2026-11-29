import { Schema } from 'effect';
import { Command, type Update } from 'foldkit';
import type { HtmlBuilder } from 'foldkit/html';
import { defineMessageUnion } from 'foldkit/message';
import * as App from './index';

export const Model = Schema.Struct({ sidebar: App.Model, path: Schema.String });
type Model = typeof Model.Type;
const Message = defineMessageUnion({
  App: { message: App.Message },
  Route: { path: Schema.String },
});
type Message = typeof Message.Type;
const M = Message;
export const init = () => ({ model: { sidebar: App.init({ id: 'starter-nav' }), path: '/' } });

export function update(model: Model, message: Message): Update.Return<Model, Message> {
  const childMessage = message._tag === 'App' ? message.message : App.Message.ClosedDrawer();
  const result = App.update(model.sidebar, childMessage);
  return {
    model: { sidebar: result.model, path: message._tag === 'Route' ? message.path : model.path },
    commands: (result.commands ?? []).map((command) =>
      Command.mapMessage(command, (message) => M.App({ message })),
    ),
  };
}

export function view(model: Model, h: HtmlBuilder<Message>) {
  const item = App.NAV_SECTIONS.flatMap((section) => section.items).find(
    (item) => item.href === model.path,
  );
  return {
    title: 'Sidebar App starter',
    body: App.view(
      model.sidebar,
      {
        activePath: model.path,
        onNavigate: (item) => M.Route({ path: item.href }),
        children: [h.h1([], [item?.label ?? 'Home'])],
      },
      { h, toMessage: (message) => M.App({ message }) },
    ),
  };
}
