import { Schema } from 'effect';
import type { Update } from 'foldkit';
import { defineMessageUnion } from 'foldkit/message';
import type { HtmlBuilder } from 'foldkit/html';
import * as TableOfContents from './fluid/components/table-of-contents';

const items = [
  { id: 'install', label: 'Install' },
  { id: 'dependencies', label: 'Dependencies', level: 2 },
  { id: 'usage', label: 'Usage' },
] as const;
export const Model = Schema.Struct({ active: Schema.NullOr(Schema.String) });
export interface Model extends Schema.Schema.Type<typeof Model> {}
export const Message = defineMessageUnion({ SectionChanged: { id: Schema.NullOr(Schema.String) } });
export type Message = typeof Message.Type;
export const init = () => ({ model: { active: 'install' } });
export function update(model: Model, message: Message): Update.Return<Model, Message> {
  return { model: { ...model, active: message.id } };
}
export function view(model: Model, h: HtmlBuilder<Message>) {
  return {
    title: 'TableOfContents example',
    body: h.main(
      [h.Class('pl-16')],
      [
        h.div(
          [h.Class('fixed left-6 top-1/2 -translate-y-1/2')],
          [
            TableOfContents.view(
              {
                items,
                activeId: model.active,
                onActiveChange: (id) => Message.SectionChanged({ id }),
              },
              h,
            ),
          ],
        ),
        ...items.map((item) => h.h2([h.Id(item.id), h.Class('min-h-screen')], [item.label])),
      ],
    ),
  };
}
