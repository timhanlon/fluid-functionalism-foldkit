import { Schema } from 'effect';
import type { Update } from 'foldkit';
import { defineMessageUnion } from 'foldkit/message';
import type { HtmlBuilder } from 'foldkit/html';
import { FilterChip, FilterChips, FilterSegment } from './fluid/components/filter-chips';

export const Model = Schema.Struct({ active: Schema.Boolean, mine: Schema.Boolean });
export type Model = typeof Model.Type;
export const Message = defineMessageUnion({ ToggledOwner: {}, Removed: {}, Added: {} });
export type Message = typeof Message.Type;
export const init = () => ({ model: { active: true, mine: true } });
export function update(model: Model, message: Message): Update.Return<Model, Message> {
  return {
    model:
      message._tag === 'ToggledOwner'
        ? { ...model, mine: !model.mine }
        : { ...model, active: message._tag === 'Added' },
  };
}
export function view(model: Model, h: HtmlBuilder<Message>) {
  return {
    title: 'Owner filters',
    body: FilterChips(
      {
        chips: model.active
          ? [
              FilterChip(
                {
                  key: 'owner',
                  label: 'Owner',
                  controls: [
                    FilterSegment(
                      {
                        label: 'Change owner',
                        text: model.mine ? 'Me' : 'Anyone',
                        onPress: Message.ToggledOwner(),
                      },
                      h,
                    ),
                  ],
                  onRemove: Message.Removed(),
                },
                h,
              ),
            ]
          : [],
        actions: model.active
          ? null
          : h.button([h.Type('button'), h.OnClick(Message.Added())], ['Add owner filter']),
      },
      h,
    ),
  };
}
