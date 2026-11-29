import { Schema } from 'effect';
import { defineMessageUnion } from 'foldkit/message';
import {
  initialExpanded,
  toggleExpanded,
  type Item,
  type Options,
} from '../../shared/accordion/expanded';
export type { Item, Options };

export const Model = Schema.Struct({ expanded: Schema.Array(Schema.String) });
export interface Model extends Schema.Schema.Type<typeof Model> {}
export const Message = defineMessageUnion({ ItemPressed: { value: Schema.String }, Noop: {} });
export type Message = typeof Message.Type;

export function init(options: Options): Model {
  return { expanded: initialExpanded(options) };
}
export function update(model: Model, message: Message, options: Options): Model {
  if (message._tag === 'Noop') return model;
  const expanded = toggleExpanded(model.expanded, message.value, options);
  return expanded === model.expanded ? model : { expanded };
}
