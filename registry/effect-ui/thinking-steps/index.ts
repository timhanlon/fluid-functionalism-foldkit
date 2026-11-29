import { Component, Mount, type View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Effect, Schema, type Scope } from 'effect';
import { Badge, type Color } from '../badge';
import { domMount } from '../dom-mount';
import { Icon } from '../icons';
import type { IconName } from '../../shared/icons/catalog';
import { mountThinkingPanel } from '../../shared/thinking-steps/collapse';
import { mountThinkingEntrance } from '../../shared/thinking-steps/entrance';
import { mountThinkingTrigger } from '../../shared/thinking-steps/trigger';
import '../../shared/thinking-steps/styles.css';

export type StepStatus = 'complete' | 'active' | 'pending' | 'upcoming' | 'error';
type Children<Msg> = View.Children<Msg, Scope.Scope>;
/** How a disclosure asks to open or close: a message for its parent, or a
 * button part of a headless owner. */
interface Toggle<Msg> {
  readonly onOpenChange?: (open: boolean) => Msg;
  readonly trigger?: View.Part<'button', []>;
}

/** Springs the panel's height; it hides only after the close settles. */
export const ThinkingPanelMotion = domMount('ThinkingPanelMotion', mountThinkingPanel);
/** Chevron rotation and the trigger's hover highlight. */
export const ThinkingTriggerMotion = domMount('ThinkingTriggerMotion', mountThinkingTrigger);
/** Staggered entrance for steps, sources and images. */
export const ThinkingEntrance = Mount.make(
  'ThinkingEntrance',
  { args: { kind: Schema.Literals(['step', 'source', 'image']), delay: Schema.Number } },
  (root: HTMLElement, { kind, delay }) =>
    Effect.acquireRelease(
      Effect.sync(() => mountThinkingEntrance(root, kind, delay)),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never), Effect.as(Component.noop)),
);

export interface ThinkingHeaderProps<Msg> extends Toggle<Msg> {
  readonly id: string;
  readonly open: boolean;
  readonly running?: boolean;
  readonly meta?: Children<Msg>;
  readonly children?: Children<Msg>;
  readonly icons?: string;
}

/** The disclosure trigger: a native button that owns aria-expanded and,
 * because the panel stays in the page, an aria-controls that always holds. */
export function ThinkingHeader<Msg>(h: Html.H<Msg>, props: ThinkingHeaderProps<Msg>) {
  const label = props.children ?? ['Thinking'];
  const button = h.button
    .id(`${props.id}-button`)
    .class('ff-thinking-trigger')
    .attrs({
      type: 'button',
      tabindex: '0',
      'aria-expanded': String(props.open),
      'aria-controls': `${props.id}-panel`,
      'data-open': String(props.open),
    });
  const toggle = props.trigger
    ? props.trigger(button)
    : props.onOpenChange
      ? button.on('click', props.onOpenChange(!props.open))
      : button;
  return h.div
    .class('ff-thinking-trigger-wrap')
    .onMount(ThinkingTriggerMotion({}))
    .children(
      h.span.class('ff-thinking-trigger-highlight').attr('aria-hidden', 'true'),
      toggle.children(
        h.span
          .key('label')
          .class('ff-thinking-trigger-label')
          .children(
            h.span.class('ff-thinking-trigger-reserve').attr('aria-hidden', 'true').children(label),
            h.span
              .class(
                'ff-thinking-trigger-text',
                props.running ? 'ff-thinking-step-shimmer' : undefined,
              )
              .children(label),
          ),
        props.meta === undefined
          ? null
          : h.span.key('meta').class('ff-thinking-trigger-meta').children(props.meta),
        h.span
          .key('chevron')
          .class('ff-thinking-chevron')
          .attr('aria-hidden', 'true')
          .children(Icon<Msg>('chevron-right', props.icons)),
      ),
    );
}

function Panel<Msg>(h: Html.H<Msg>, id: string, open: boolean, children: Children<Msg>) {
  return h.div
    .id(`${id}-panel`)
    .class('ff-thinking-panel')
    .attr('data-open', String(open))
    .onMount(ThinkingPanelMotion({}))
    .children(
      h.div
        .class('ff-thinking-panel-clip')
        .children(h.div.class('ff-thinking-panel-inner').children(children)),
    );
}

export const ThinkingContent = <Msg>(h: Html.H<Msg>, children: Children<Msg>) =>
  h.div.class('ff-thinking-content').children(children);

/** Open follows the parent's choice, then running, then defaultOpen. */
export const resolveOpen = (props: {
  readonly open?: boolean;
  readonly running?: boolean;
  readonly defaultOpen?: boolean;
}): boolean => props.open ?? props.running ?? props.defaultOpen ?? true;

export interface ThinkingStepsProps<Msg> extends Toggle<Msg> {
  readonly id: string;
  /** A parent-owned reader choice. Omit to follow running, then defaultOpen. */
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly running?: boolean;
  readonly meta?: Children<Msg>;
  readonly header?: Children<Msg>;
  readonly children: Children<Msg>;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly icons?: string;
}

export function ThinkingSteps<Msg>(h: Html.H<Msg>, props: ThinkingStepsProps<Msg>) {
  const open = resolveOpen(props);
  return h.div
    .class('ff-thinking-steps')
    .attrs({ 'data-size': props.size ?? 'default', 'data-radius': props.radius ?? 'rounded' })
    .children(
      ThinkingHeader(h, {
        id: props.id,
        open,
        onOpenChange: props.onOpenChange,
        trigger: props.trigger,
        running: props.running,
        meta: props.meta,
        children: props.header,
        icons: props.icons,
      }),
      Panel(h, props.id, open, [ThinkingContent(h, props.children)]),
    );
}

export interface ThinkingStepProps<Msg> {
  readonly key?: string;
  readonly icon?: IconName;
  readonly icons?: string;
  readonly showIcon?: boolean;
  readonly label: string;
  readonly description?: string;
  readonly meta?: Children<Msg>;
  /** Only http(s) addresses and single-slash site paths become links. */
  readonly href?: string;
  readonly status?: StepStatus;
  readonly delay?: number;
  readonly isLast?: boolean;
  readonly children?: Children<Msg>;
}

export function ThinkingStep<Msg>(h: Html.H<Msg>, props: ThinkingStepProps<Msg>) {
  if (props.status === 'pending') return null;
  const active = props.status === 'active';
  const href = props.href && /^(https?:\/\/|\/(?!\/))/i.test(props.href) ? props.href : undefined;
  const labelClass = [
    'ff-thinking-step-label',
    active ? 'ff-thinking-step-shimmer' : undefined,
  ] as const;
  const label = [props.label, active ? '…' : null];
  const root = h.div.class('ff-thinking-step').attr('data-status', props.status ?? 'complete');
  return (props.key ? root.key(props.key) : root)
    .onMount(ThinkingEntrance({ kind: 'step', delay: props.delay ?? 0.08 }))
    .children(
      h.div.class('ff-thinking-step-inner').children(
        h.div.class('ff-thinking-step-row').children(
          h.div
            .class('ff-thinking-step-icon-column')
            .children(
              h.div
                .class('ff-thinking-step-icon')
                .children(
                  props.showIcon === false
                    ? h.span.class('ff-thinking-dot').attr('aria-hidden', 'true')
                    : Icon<Msg>(props.icon ?? 'dot', props.icons),
                ),
              props.isLast
                ? null
                : h.div.class('ff-thinking-connector').attr('aria-hidden', 'true'),
            ),
          h.div.class('ff-thinking-step-copy').children(
            h.span.class('ff-thinking-step-heading').children(
              href
                ? h.a
                    .key('link')
                    .class(...labelClass)
                    .attrs({ href, target: '_blank', rel: 'noreferrer' })
                    .children(label, h.span.class('sr-only').children(' (opens in a new tab)'))
                : h.span
                    .key('label')
                    .class(...labelClass)
                    .children(label),
              props.meta === undefined
                ? null
                : h.span.key('meta').class('ff-thinking-step-meta').children(props.meta),
            ),
            props.description
              ? h.span
                  .key('description')
                  .class('ff-thinking-step-description')
                  .children(props.description)
              : null,
            props.children ?? [],
          ),
        ),
      ),
    );
}

export interface ThinkingDetailsProps<Msg> extends Toggle<Msg> {
  readonly id: string;
  /** Starts closed by reference default. Independent of the root. */
  readonly open: boolean;
  readonly summary: string;
  readonly details?: readonly string[];
  readonly children?: Children<Msg>;
  readonly icons?: string;
}

export function ThinkingDetails<Msg>(h: Html.H<Msg>, props: ThinkingDetailsProps<Msg>) {
  return h.div.class('ff-thinking-details').children(
    ThinkingHeader(h, {
      id: props.id,
      open: props.open,
      onOpenChange: props.onOpenChange,
      trigger: props.trigger,
      children: [props.summary],
      icons: props.icons,
    }),
    Panel(h, props.id, props.open, [
      h.div.class('ff-thinking-detail-lines').children(
        (props.details ?? []).map((text, index) =>
          h.span.key(`line-${index}`).class('ff-thinking-detail-line').children(text),
        ),
        props.children ?? [],
      ),
    ]),
  );
}

export const ThinkingSources = <Msg>(h: Html.H<Msg>, children: Children<Msg>) =>
  h.div.class('ff-thinking-sources').children(children);

export function ThinkingSource<Msg>(
  h: Html.H<Msg>,
  props: { readonly color?: Color; readonly delay?: number; readonly children: Children<Msg> },
) {
  return h.span
    .class('ff-thinking-source')
    .onMount(ThinkingEntrance({ kind: 'source', delay: props.delay ?? 0 }))
    .children(
      Badge(h, {
        variant: 'solid',
        size: 'sm',
        color: props.color ?? 'gray',
        children: props.children,
      }),
    );
}

export function ThinkingImage<Msg>(
  h: Html.H<Msg>,
  props: {
    readonly src: string;
    readonly alt?: string;
    readonly caption?: string;
    readonly delay?: number;
  },
) {
  return h.div
    .class('ff-thinking-image')
    .onMount(ThinkingEntrance({ kind: 'image', delay: props.delay ?? 0 }))
    .children(
      h.img.attrs({ src: props.src, alt: props.alt ?? '' }),
      props.caption ? h.span.class('ff-thinking-image-caption').children(props.caption) : null,
    );
}
