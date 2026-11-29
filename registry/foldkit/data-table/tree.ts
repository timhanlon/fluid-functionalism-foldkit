// Fluid Functionalism f801409, registry/default/data-table.tsx SubRowGuides/ExpandToggle.
import type { Row } from '@tanstack/table-core';
import type { Html, HtmlBuilder } from 'foldkit/html';
import * as Button from '../button';
import * as Tooltip from '../tooltip';
import { icon } from '../icons';
import { Message, tooltipModel, type Model } from './state';
import type { Props } from '../../shared/data-table/types';
import * as style from '../../shared/data-table/classes';

export interface TreeCell {
  readonly columnId: string | undefined;
  readonly continues: boolean;
}
export function cell<T>(
  model: Model,
  row: Row<T>,
  props: Props<T>,
  continues: boolean,
  content: readonly (Html | string)[],
  h: HtmlBuilder<Message>,
): readonly Html[] {
  const expandable = row.getCanExpand(),
    expanded = row.getIsExpanded();
  const guide = (part: string) =>
    h.span(
      [
        h.DataAttribute('guide', part),
        h.Class(style.treeGuide(part, row.subRows.length > 0, continues)),
        h.AriaHidden(true),
        h.DataAttribute('continues', String(continues)),
        h.DataAttribute('chevron', String(row.subRows.length > 0)),
      ],
      [],
    );
  const count = row.subRows.length,
    action = expanded ? 'Collapse' : 'Expand';
  const key = `expand-${row.id}`;
  const toggle = expandable
    ? h.submodel({
        slotId: `tip-${key}`,
        model: tooltipModel(model, key),
        view: Tooltip.view,
        toParentMessage: (message) =>
          Message.Tooltip({ generation: model.generation, key, message }),
        viewInputs: {
          content: `${action} ${count}`,
          side: 'top',
          radius: props.radius,
          renderTrigger: (attributes) =>
            Button.view(
              {
                label: `${action} ${count} ${count === 1 ? 'sub-row' : 'sub-rows'}`,
                children: [
                  h.span(
                    [
                      h.DataAttribute('slot', 'data-table-expander-chevron'),
                      h.Class(style.expanderChevron),
                      h.DataAttribute('expanded', String(expanded)),
                    ],
                    [icon('chevron-right', props.icons, h)],
                  ),
                ],
                variant: 'ghost',
                size: 'icon-compact',
                radius: props.radius,
                className: `relative z-[1] flex size-6 shrink-0 items-center justify-center text-muted-foreground outline-none transition-colors duration-80 hover:bg-hover hover:text-foreground [&_svg]:stroke-[1.75] ${props.radius === 'sharp' ? 'rounded-[1px]' : 'rounded-[4px]'}`,
                onClick: Message.RowExpanded({ rowId: row.id }),
                attributes: [...attributes, h.Tabindex(-1), h.AriaExpanded(expanded)],
              },
              h,
            ),
        },
      })
    : h.span(
        [
          h.DataAttribute('slot', 'data-table-expander-space'),
          h.Class(style.expanderSpace),
          h.AriaHidden(true),
        ],
        [],
      );
  return [
    ...(row.depth > 0 ? [guide('above')] : []),
    ...(row.subRows.length && (expanded || (row.depth > 0 && continues)) ? [guide('below')] : []),
    h.div(
      [h.DataAttribute('slot', 'data-table-tree'), h.Class(style.tree)],
      [
        h.span(
          [h.DataAttribute('slot', 'data-table-expander-slot'), h.Class(style.expanderSlot)],
          [toggle],
        ),
        h.span(
          [h.DataAttribute('slot', 'data-table-tree-value'), h.Class(style.treeValue)],
          content,
        ),
      ],
    ),
  ];
}
