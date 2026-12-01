import type { Attribute, Html, HtmlBuilder } from 'foldkit/html';
import { cn } from '../../../src/lib/utils';
import { elevatedSurface, pageSurface } from '../../shared/surface-context';
import { surfaceClasses, surfaceVariable } from '../../shared/surface-classes';

export interface ElevatedProps<Msg> {
  readonly offset: number;
  readonly substrate?: number;
  readonly shadowLevel?: number;
  readonly className?: string;
  readonly attributes?: readonly Attribute<Msg>[];
  readonly children?:
    | readonly (Html | string | null)[]
    | ((level: number) => readonly (Html | string | null)[]);
}

export function Elevated<Msg>(props: ElevatedProps<Msg>, h: HtmlBuilder<Msg>): Html {
  const level = elevatedSurface(props.substrate ?? pageSurface, props.offset);
  return h.div(
    [
      ...(props.attributes ?? []),
      h.Class(
        cn(surfaceClasses(level, props.shadowLevel), surfaceVariable(level), props.className),
      ),
    ],
    typeof props.children === 'function' ? props.children(level) : (props.children ?? []),
  );
}
