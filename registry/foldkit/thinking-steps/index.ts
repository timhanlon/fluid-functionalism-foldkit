import { weightClass } from '../../shared/icons/classes';
import { Disclosure } from '@foldkit/ui';
import type { Attribute, ChildAttribute, Html, HtmlBuilder } from 'foldkit/html';
import { icon, type IconName } from '../icons';
import * as Badge from '../badge';
import { PanelMounted } from './collapse-runtime';
import { TriggerMounted } from './trigger-runtime';
import { Entered } from './entrance-runtime';
import * as style from '../../shared/thinking-steps/classes';
export type StepStatus = 'complete' | 'active' | 'pending' | 'upcoming' | 'error';
type Attributes<Message> = readonly (Attribute<Message> | ChildAttribute)[];
export interface Props<Message> {
  readonly id: string;
  /** A parent-owned reader choice. Omit to follow running, then defaultOpen.
   * Persist onOpenChange here so the reader's choice survives status changes. */
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly running?: boolean;
  /** Muted header content, such as a duration or step count. */
  readonly meta?: readonly (Html | string)[];
  readonly onOpenChange: (open: boolean) => Message;
  readonly header?: readonly (Html | string)[];
  readonly children: readonly Html[];
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly icons?: string;
  readonly attributes?: Attributes<Message>;
  readonly headerAttributes?: Attributes<Message>;
  readonly contentAttributes?: Attributes<Message>;
}
export interface HeaderProps<Message> {
  readonly open: boolean;
  readonly running?: boolean;
  readonly meta?: readonly (Html | string)[];
  readonly children?: readonly (Html | string)[];
  readonly icons?: string;
  /** Use the Disclosure button attribute bundle to retain native semantics. */
  readonly attributes: Attributes<Message>;
}
export function header<Message>(props: HeaderProps<Message>, h: HtmlBuilder<Message>): Html {
  const label = props.children ?? ['Thinking'];
  return h.div(
    [
      h.DataAttribute('slot', 'thinking-trigger-wrap'),
      h.Class(style.triggerWrap),
      h.OnMount(TriggerMounted()),
    ],

    [
      h.span(
        [
          h.DataAttribute('slot', 'thinking-trigger-highlight'),
          h.Class(style.triggerHighlight),
          h.AriaHidden(true),
        ],
        [],
      ),
      h.button(
        [
          h.DataAttribute('slot', 'thinking-trigger'),
          h.Class(style.trigger),
          ...props.attributes,
          h.DataAttribute('open', String(props.open)),
        ],
        [
          h.span(
            [
              h.Key('label'),
              h.DataAttribute('slot', 'thinking-trigger-label'),
              h.Class(style.triggerLabel),
            ],
            [
              h.span(
                [
                  h.DataAttribute('slot', 'thinking-trigger-reserve'),
                  h.Class(style.triggerReserve),
                  h.AriaHidden(true),
                ],
                label,
              ),
              h.span(
                [
                  h.DataAttribute('slot', 'thinking-trigger-text'),
                  h.Class(style.triggerText(props.running)),
                ],
                label,
              ),
            ],
          ),
          props.meta === undefined
            ? null
            : h.span(
                [
                  h.Key('meta'),
                  h.DataAttribute('slot', 'thinking-trigger-meta'),
                  h.Class(style.triggerMeta),
                ],
                props.meta,
              ),
          h.span(
            [
              h.Key('chevron'),
              h.DataAttribute('slot', 'thinking-chevron'),
              h.Class(`${style.chevron} ${weightClass.thinkingChevron}`),
              h.AriaHidden(true),
            ],
            [icon('chevron-right', props.icons, h)],
          ),
        ],
      ),
    ],
  );
}
export function content<Message>(
  props: { readonly children: readonly Html[]; readonly attributes?: Attributes<Message> },
  h: HtmlBuilder<Message>,
): Html {
  return h.div(
    [
      h.DataAttribute('slot', 'thinking-content'),
      h.Class(style.content),
      ...(props.attributes ?? []),
    ],
    props.children,
  );
}
function panel<Message>(
  props: {
    readonly open: boolean;
    readonly children: readonly Html[];
    readonly attributes: Attributes<Message>;
  },
  h: HtmlBuilder<Message>,
): Html {
  return h.div(
    [
      h.DataAttribute('slot', 'thinking-panel'),
      h.Class(style.panel),
      ...props.attributes,
      h.DataAttribute('open', String(props.open)),
      h.OnMount(PanelMounted()),
    ],
    [
      h.div(
        [h.DataAttribute('slot', 'thinking-panel-clip'), h.Class(style.panelClip)],
        [
          h.div(
            [h.DataAttribute('slot', 'thinking-panel-inner'), h.Class(style.panelInner)],
            props.children,
          ),
        ],
      ),
    ],
  );
}
/** Resolve source precedence without storing primitive state outside the parent. */
export const resolveOpen = (
  props: Pick<Props<never>, 'open' | 'running' | 'defaultOpen'>,
): boolean => props.open ?? props.running ?? props.defaultOpen ?? true;
export function view<Message>(props: Props<Message>, h: HtmlBuilder<Message>): Html {
  const open = resolveOpen(props);
  return Disclosure.view(
    {
      id: props.id,
      isOpen: open,
      onToggle: props.onOpenChange,
      toView: (attributes) =>
        h.div(
          [
            h.DataAttribute('slot', 'thinking-steps'),
            h.Class(style.root),
            h.DataAttribute('size', props.size ?? 'default'),
            h.DataAttribute('radius', props.radius ?? 'rounded'),
            ...(props.attributes ?? []),
          ],
          [
            header(
              {
                open,
                running: props.running,
                meta: props.meta,
                children: props.header,
                icons: props.icons,
                attributes: [
                  ...attributes.button,
                  h.AriaControls(`${props.id}-panel`),
                  ...(props.headerAttributes ?? []),
                ],
              },
              h,
            ),
            panel(
              {
                open,
                attributes: attributes.panel,
                children: [
                  content({ children: props.children, attributes: props.contentAttributes }, h),
                ],
              },
              h,
            ),
          ],
        ),
    },
    h,
  );
}
export interface StepProps<Message> {
  readonly key?: string;
  readonly icon?: IconName;
  readonly icons?: string;
  readonly showIcon?: boolean;
  readonly label: string;
  readonly description?: string;
  readonly meta?: readonly (Html | string)[];
  /** Only http(s) addresses and single-slash site paths become links. */
  readonly href?: string;
  readonly status?: StepStatus;
  readonly delay?: number;
  readonly isLast?: boolean;
  readonly children?: readonly (Html | string)[];
  readonly attributes?: Attributes<Message>;
}
export function step<Message>(props: StepProps<Message>, h: HtmlBuilder<Message>): Html {
  if (props.status === 'pending') return null;
  const active = props.status === 'active';
  const href = props.href && /^(https?:\/\/|\/(?!\/))/i.test(props.href) ? props.href : undefined;
  const labelAttributes = [
    h.DataAttribute('slot', 'thinking-step-label'),
    h.Class(style.stepLabel(props.status, href)),
  ];
  const label = [props.label, active ? '…' : null];
  return h.div(
    [
      ...(props.key ? [h.Key(props.key)] : []),
      h.DataAttribute('slot', 'thinking-step'),
      h.Class(style.step),
      h.DataAttribute('status', props.status ?? 'complete'),
      h.OnMount(Entered({ kind: 'step', delay: props.delay ?? 0.08 })),
      ...(props.attributes ?? []),
    ],
    [
      h.div(
        [h.DataAttribute('slot', 'thinking-step-inner')],
        [
          h.div(
            [h.DataAttribute('slot', 'thinking-step-row'), h.Class(style.stepRow)],
            [
              h.div(
                [
                  h.DataAttribute('slot', 'thinking-step-icon-column'),
                  h.Class(style.stepIconColumn),
                ],
                [
                  h.div(
                    [
                      h.DataAttribute('slot', 'thinking-step-icon'),
                      h.Class(style.stepIcon(props.status)),
                    ],
                    [
                      props.showIcon === false
                        ? h.span(
                            [
                              h.DataAttribute('slot', 'thinking-dot'),
                              h.Class(style.dot),
                              h.AriaHidden(true),
                            ],
                            [h.span([h.Class(style.dotInner)], [])],
                          )
                        : icon(props.icon ?? 'dot', props.icons, h),
                    ],
                  ),
                  props.isLast
                    ? null
                    : h.div(
                        [
                          h.DataAttribute('slot', 'thinking-connector'),
                          h.Class(style.connector),
                          h.AriaHidden(true),
                        ],
                        [],
                      ),
                ],
              ),
              h.div(
                [h.DataAttribute('slot', 'thinking-step-copy'), h.Class(style.stepCopy)],
                [
                  h.span(
                    [h.DataAttribute('slot', 'thinking-step-heading'), h.Class(style.stepHeading)],
                    [
                      href
                        ? h.a(
                            [
                              ...labelAttributes,
                              h.Href(href),
                              h.Target('_blank'),
                              h.Rel('noreferrer'),
                            ],
                            [...label, h.span([h.Class('sr-only')], [' (opens in a new tab)'])],
                          )
                        : h.span(labelAttributes, label),
                      props.meta === undefined
                        ? null
                        : h.span(
                            [
                              h.DataAttribute('slot', 'thinking-step-meta'),
                              h.Class(style.stepMeta),
                            ],
                            props.meta,
                          ),
                    ],
                  ),
                  props.description
                    ? h.span(
                        [
                          h.DataAttribute('slot', 'thinking-step-description'),
                          h.Class(style.stepDescription),
                        ],
                        [props.description],
                      )
                    : null,
                  ...(props.children ?? []),
                ],
              ),
            ],
          ),
        ],
      ),
    ],
  );
}
export interface DetailsProps<Message> {
  readonly id: string;
  /** Initialize to false for the reference default. Independent of the root. */
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => Message;
  readonly summary: string;
  readonly details?: readonly string[];
  readonly children?: readonly Html[];
  readonly icons?: string;
  readonly attributes?: Attributes<Message>;
}
export function details<Message>(props: DetailsProps<Message>, h: HtmlBuilder<Message>): Html {
  return Disclosure.view(
    {
      id: props.id,
      isOpen: props.open,
      onToggle: props.onOpenChange,
      toView: (attributes) =>
        h.div(
          [
            h.DataAttribute('slot', 'thinking-details'),
            h.Class(style.details),
            ...(props.attributes ?? []),
          ],
          [
            header(
              {
                open: props.open,
                children: [props.summary],
                icons: props.icons,
                attributes: [...attributes.button, h.AriaControls(`${props.id}-panel`)],
              },
              h,
            ),
            panel(
              {
                open: props.open,
                attributes: attributes.panel,
                children: [
                  h.div(
                    [h.DataAttribute('slot', 'thinking-detail-lines'), h.Class(style.detailLines)],
                    [
                      ...(props.details ?? []).map((text) =>
                        h.span(
                          [
                            h.DataAttribute('slot', 'thinking-detail-line'),
                            h.Class(style.detailLine),
                          ],
                          [text],
                        ),
                      ),
                      ...(props.children ?? []),
                    ],
                  ),
                ],
              },
              h,
            ),
          ],
        ),
    },
    h,
  );
}
export function sources<Message>(
  props: { readonly children: readonly Html[]; readonly attributes?: Attributes<Message> },
  h: HtmlBuilder<Message>,
): Html {
  return h.div(
    [
      h.DataAttribute('slot', 'thinking-sources'),
      h.Class(style.sources),
      ...(props.attributes ?? []),
    ],
    props.children,
  );
}
export function source<Message>(
  props: {
    readonly color?: Badge.Color;
    readonly delay?: number;
    readonly children: readonly (Html | string)[];
    readonly attributes?: Attributes<Message>;
  },
  h: HtmlBuilder<Message>,
): Html {
  return h.span(
    [
      h.DataAttribute('slot', 'thinking-source'),
      h.Class(style.source),
      h.OnMount(Entered({ kind: 'source', delay: props.delay ?? 0 })),
      ...(props.attributes ?? []),
    ],
    [
      Badge.view(
        {
          className: style.item,
          variant: 'solid',
          size: 'sm',
          color: props.color ?? 'gray',
          children: props.children,
        },
        h,
      ),
    ],
  );
}
export function image<Message>(
  props: {
    readonly src: string;
    readonly alt?: string;
    readonly caption?: string;
    readonly delay?: number;
    readonly attributes?: Attributes<Message>;
  },
  h: HtmlBuilder<Message>,
): Html {
  return h.div(
    [
      h.DataAttribute('slot', 'thinking-image'),
      h.Class(style.image),
      h.OnMount(Entered({ kind: 'image', delay: props.delay ?? 0 })),
      ...(props.attributes ?? []),
    ],
    [
      h.img([h.Class(style.photo), h.Src(props.src), h.Alt(props.alt ?? '')]),
      props.caption
        ? h.span(
            [h.DataAttribute('slot', 'thinking-image-caption'), h.Class(style.imageCaption)],
            [props.caption],
          )
        : null,
    ],
  );
}
