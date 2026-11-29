// The Effect UI DataTable's hover markers, as the Foldkit hover-markers.ts
// draws them: a decorative grip and an empty selection box the runtime shows
// over the lit row, where the row's own controls stay hidden until hover.
import type { Html } from '@effect/ui/html';
import type { Column, Row } from '@tanstack/table-core';
import { Icon } from '../icons';
import type { TableHoverMarker } from '../table';
import { markerColumns } from '../../shared/data-table/markers';
import { DataTableMessage as M, type EffectProps } from './effect-model';

type Msg = typeof M.Type;

export function HoverMarkers<T>(
  h: Html.H<Msg>,
  rows: readonly Row<T>[],
  columns: readonly Column<T>[],
  props: EffectProps<T>,
): readonly TableHoverMarker<Msg>[] {
  const { reorder, boxLeft } = markerColumns(columns, props);
  if (props.loading || props.rowHover === false || (!reorder && boxLeft < 0)) return [];
  return rows.map((row, index) => ({
    index,
    content: h.div.class('ff-data-table-markers').children(
      reorder
        ? h.span
            .class('ff-data-table-marker ff-data-table-marker-grip')
            .attr('data-shown', String(row.depth === 0))
            .children(Icon<Msg>('grip-vertical', props.icons))
        : null,
      boxLeft >= 0
        ? h.span
            .class('ff-data-table-marker ff-data-table-marker-check')
            .style({ left: `${boxLeft}px` })
            .attr(
              'data-shown',
              String(row.getCanSelect() && !row.getIsSelected() && !row.getIsSomeSelected()),
            )
            .children(h.span.class('ff-data-table-marker-box'))
        : null,
    ),
  }));
}
