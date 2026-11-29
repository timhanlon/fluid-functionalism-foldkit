import { UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Schema } from 'effect';
import { Button } from './fluid/components/button';
import { Select } from './fluid/components/select';
import { DatePicker } from './fluid/components/date-picker';
import { fromNative } from './fluid/components/calendar/dates';
import { Selection, none, toSelected } from './fluid/components/calendar/selection';

const StarterMessage = UiSchema.TaggedEnum({
  Clicked: {},
  PickedPlan: { value: Schema.String },
  ChangedDate: { value: Selection },
});
const M = StarterMessage;

export const Starter = Html.component({
  name: 'Starter',
  model: Schema.Struct({ count: Schema.Number, plan: Schema.String, date: Selection }),
  message: StarterMessage,
}).make({
  init: () => ({ count: 0, plan: 'personal', date: none() }),
  update: ($, message) =>
    M.match(message, {
      Clicked: () => $.evolve({ count: (count) => count + 1 }),
      PickedPlan: ({ value }) => $.evolve({ plan: value }),
      ChangedDate: ({ value }) => $.evolve({ date: value }),
    }),
  view: (h, model) => {
    const selected = toSelected(model.date);
    return h.main.children(
      h.h1.children('Fluid Effect UI'),
      h.p.children('Editable components installed from the source registry.'),
      h.section.children(
        h.h2.children('Button'),
        Button(h, { children: `Clicked ${model.count} times`, onPress: M.Clicked() }),
      ),
      h.section.class('starter-select').children(
        h.h2.children('Select'),
        Select(h, {
          key: 'plan',
          props: {
            label: 'Plan',
            value: model.plan,
            items: [
              { value: 'personal', label: 'Personal' },
              { value: 'team', label: 'Team' },
              { value: 'enterprise', label: 'Enterprise', disabled: true },
            ],
          },
          onPick: (value) => M.PickedPlan({ value }),
        }),
        h.p
          .class('starter-status')
          .attr('aria-live', 'polite')
          .children(`Selected plan: ${model.plan}`),
      ),
      h.section.children(
        h.h2.children('DatePicker'),
        DatePicker(h, {
          key: 'appointment',
          props: {
            id: 'starter-appointment',
            label: 'Appointment',
            mode: 'single',
            today: fromNative(new Date()),
            value: model.date,
          },
          onEmit: {
            ValueChanged: ({ value }) => M.ChangedDate({ value }),
            TimeChanged: () => undefined,
            TimeRangeChanged: () => undefined,
            Cleared: ({ value }) => M.ChangedDate({ value }),
            OpenChanged: () => undefined,
          },
        }),
        h.p
          .class('starter-status')
          .attr('aria-live', 'polite')
          .children(
            `Selected date: ${selected instanceof Date ? selected.toLocaleDateString('en-CA') : 'none'}`,
          ),
      ),
    );
  },
});
