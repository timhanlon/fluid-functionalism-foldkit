// The Effect UI DataTable's tree cell, as the Foldkit tree.ts draws it: the
// guides that join a sub-row to its parent, and the expand toggle with its
// tooltip before the cell's value.
import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import type { Row } from '@tanstack/table-core';
import type { Scope } from 'effect';
import { Button } from '../button';
import { Icon } from '../icons';
import { Tooltip } from '../tooltip';
import { DataTableMessage as M, type EffectProps } from './effect-model';
import * as style from '../../shared/data-table/classes';

type Msg = typeof M.Type;

export function TreeCell<T>(
  h: Html.H<Msg>,
  row: Row<T>,
  props: EffectProps<T>,
  continues: boolean,
  content: View.Content<Msg, Scope.Scope> | null,
) {
  const expanded = row.getIsExpanded();
  const guide = (part: string) =>
    h.span
      .key(`guide-${part}`)
      .attr('data-guide', part)
      .class(style.treeGuide(part, row.subRows.length > 0, continues))
      .attrs({
        'aria-hidden': 'true',
        'data-continues': String(continues),
        'data-chevron': String(row.subRows.length > 0),
      });
  const count = row.subRows.length,
    action = expanded ? 'Collapse' : 'Expand';
  const toggle = row.getCanExpand()
    ? Tooltip(h, {
        key: `tip-expand-${row.id}`,
        props: { content: `${action} ${count}`, side: 'top', radius: props.radius },
        trigger: (element) =>
          Button(h, {
            element,
            label: `${action} ${count} ${count === 1 ? 'sub-row' : 'sub-rows'}`,
            children: h.span
              .attr('data-slot', 'data-table-expander-chevron')
              .class(style.expanderChevron)
              .attr('data-expanded', String(expanded))
              .children(Icon<Msg>('chevron-right', props.icons)),
            variant: 'ghost',
            size: 'icon-compact',
            radius: props.radius,
            className: `relative z-[1] flex size-6 shrink-0 items-center justify-center text-muted-foreground outline-none transition-colors duration-80 hover:bg-hover hover:text-foreground [&_svg]:stroke-[1.75] ${props.radius === 'sharp' ? 'rounded-[1px]' : 'rounded-[4px]'}`,
            onPress: M.ReportedTable({ action: { _tag: 'RowExpanded', rowId: row.id } }),
            // After the Fluid button's own attributes: the row keeps the tab stop.
          }).attrs({ tabindex: '-1', 'aria-expanded': String(expanded) }),
      })
    : h.span
        .attr('data-slot', 'data-table-expander-space')
        .class(style.expanderSpace)
        .attr('aria-hidden', 'true');
  return [
    row.depth > 0 ? guide('above') : null,
    row.subRows.length && (expanded || (row.depth > 0 && continues)) ? guide('below') : null,
    h.div
      .key('tree')
      .attr('data-slot', 'data-table-tree')
      .class(style.tree)
      .children(
        h.span
          .attr('data-slot', 'data-table-expander-slot')
          .class(style.expanderSlot)
          .children(toggle),
        h.span.attr('data-slot', 'data-table-tree-value').class(style.treeValue).children(content),
      ),
  ];
}
