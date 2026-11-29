import { defineSilentMount } from '../silent-mount';
import { Effect } from 'effect';
import { Mount } from 'foldkit';
import type { Html, HtmlBuilder } from 'foldkit/html';
import { mountCheckboxGroup } from '../../shared/checkbox-group/behaviour';
import { groupClass } from '../../shared/checkbox-group/classes';

const Mounted = defineSilentMount('CheckboxGroup.Mount', {
  execute: ({ element }) =>
    Effect.acquireRelease(
      Effect.sync(() => (element instanceof HTMLElement ? mountCheckboxGroup(element) : () => {})),
      (dispose) => Effect.sync(dispose),
    ).pipe(Effect.andThen(Effect.never)),
});
export interface Props {
  readonly children: readonly Html[];
  readonly label: string;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
}
export function view<Message>(props: Props, h: HtmlBuilder<Message>): Html {
  return h.div(
    [
      h.Class(groupClass),
      h.DataAttribute('slot', 'checkbox-group'),
      h.Role('group'),
      h.AriaLabel(props.label),
      h.DataAttribute('size', props.size ?? 'default'),
      h.DataAttribute('radius', props.radius ?? 'rounded'),
      h.OnMount(Mounted()),
    ],
    props.children,
  );
}
