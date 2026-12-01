import type { Html } from '@effect/ui/html';
import type { View } from '@effect/ui';
import { cn } from '../../../src/lib/utils';
import { elevatedSurface, pageSurface } from '../../shared/surface-context';
import { surfaceClasses, surfaceVariable } from '../../shared/surface-classes';

export interface ElevatedProps<Msg, Children extends View.Input<Msg, any>> {
  readonly offset: number;
  readonly substrate?: number;
  readonly shadowLevel?: number;
  readonly className?: string;
  readonly element?: Html.Element<Msg, never, any, any, 'div'>;
  readonly children?: Children | ((level: number) => Children);
}

export function Elevated<Msg, Children extends View.Input<Msg, any>>(
  h: Html.H<Msg>,
  props: ElevatedProps<Msg, Children>,
) {
  const level = elevatedSurface(props.substrate ?? pageSurface, props.offset);
  return (props.element ?? h.div)
    .class(cn(surfaceClasses(level, props.shadowLevel), surfaceVariable(level), props.className))
    .children(typeof props.children === 'function' ? props.children(level) : props.children);
}
