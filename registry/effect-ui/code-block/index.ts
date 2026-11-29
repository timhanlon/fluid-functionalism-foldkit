import { Command, Component, UiSchema, type View } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Effect, Schema, type Scope } from 'effect';
import { Button } from '../button';
import { CopyButtonMessage, WriteClipboard } from '../copy-button';
import { Icon } from '../icons';
import { ScrollArea } from '../scroll-area';
import { path, svg } from '../svg';
import { Tooltip } from '../tooltip';
import '../../shared/code-block/styles.css';

export const CodeBlockProps = Schema.Struct({
  /** The exact clipboard payload, whatever the content shows. */
  code: Schema.String,
  language: Schema.optional(Schema.String),
  title: Schema.optional(Schema.String),
  wrap: Schema.optional(Schema.Boolean),
  maxHeight: Schema.optional(Schema.Number),
  hideHeader: Schema.optional(Schema.Boolean),
  size: Schema.optional(Schema.Literals(['default', 'compact'])),
  radius: Schema.optional(Schema.Literals(['rounded', 'pill', 'sharp'])),
  icons: Schema.optional(Schema.String),
  className: Schema.optional(Schema.String),
});
export type CodeBlockProps = typeof CodeBlockProps.Type;

export const CodeBlockMessage = UiSchema.TaggedEnum({
  ClickedCopy: {},
  SucceededWriteClipboard: {},
  FailedWriteClipboard: {},
  CompletedWaitBeforeClearing: {},
});
type CodeBlockMessage = typeof CodeBlockMessage.Type;
export const CodeBlockEvents = UiSchema.TaggedEnum({ Copied: {} });

/** Keeps the result glyph for two seconds; a new copy restarts it. */
export const WaitBeforeClearing = Command.make(
  'WaitBeforeClearing',
  { args: {}, mode: 'switch' },
  () => Effect.sleep('2 seconds').pipe(Effect.as(CodeBlockMessage.CompletedWaitBeforeClearing())),
);

const copyResult = (message: typeof CopyButtonMessage.Type): CodeBlockMessage =>
  message._tag === 'SucceededWriteClipboard'
    ? CodeBlockMessage.SucceededWriteClipboard()
    : CodeBlockMessage.FailedWriteClipboard();

/** A code panel with a heading and a copy button that shows its result. The
 * parent passes the content, highlighted or plain, in the `content` slot. */
export const CodeBlockNoDeps = Html.component({
  name: 'CodeBlock',
  props: CodeBlockProps,
  model: Schema.Struct({
    shown: Schema.Boolean,
    result: Schema.Literals(['copied', 'error']),
    /** Restarts the result glyph's draw on every copy. */
    feedbackRevision: Schema.Number,
  }),
  message: CodeBlockMessage,
  events: CodeBlockEvents,
  slots: ['content'],
}).make({
  init: () => ({ shown: false, result: 'copied' as const, feedbackRevision: 0 }),
  update: ($, message) =>
    CodeBlockMessage.match(message, {
      ClickedCopy: () =>
        $.run(WriteClipboard.make({ text: $.props.code }).pipe(Command.map(copyResult))),
      SucceededWriteClipboard: () =>
        $.evolve({ shown: true, result: 'copied', feedbackRevision: (n) => n + 1 })
          .run(WaitBeforeClearing.make({}))
          .emit(CodeBlockEvents.Copied()),
      FailedWriteClipboard: () =>
        $.evolve({ shown: true, result: 'error', feedbackRevision: (n) => n + 1 }).run(
          WaitBeforeClearing.make({}),
        ),
      CompletedWaitBeforeClearing: () => $.evolve({ shown: false }),
    }),
  view: (h, model) => {
    const props = h.props;
    type Msg = CodeBlockMessage;
    const label = model.shown ? (model.result === 'copied' ? 'Copied' : 'Copy failed') : 'Copy';
    const copy = () =>
      h.span
        .key('copy')
        .class('ff-code-copy-slot')
        .children(
          Tooltip(h, {
            props: { content: label, radius: props.radius },
            trigger: (element) =>
              Button(h, {
                element,
                label: 'Copy code',
                variant: 'ghost',
                size: 'icon-compact',
                radius: props.radius,
                onPress: CodeBlockMessage.ClickedCopy(),
                className: 'ff-code-copy',
                children: [
                  h.span
                    .class('ff-code-glyphs')
                    .attrs({
                      'aria-hidden': 'true',
                      'data-shown': String(model.shown),
                      'data-result': model.result,
                    })
                    .children(
                      h.span.class('ff-code-copy-glyph').children(Icon<Msg>('copy', props.icons)),
                      h.span.class('ff-code-result-glyph').children(
                        svg<Msg>()
                          .attrs({
                            width: '14',
                            height: '14',
                            viewBox: '2 4 20 16',
                            fill: 'none',
                            stroke: 'currentColor',
                            'stroke-width': '2',
                            'stroke-linecap': 'round',
                            'stroke-linejoin': 'round',
                          })
                          .children(
                            path<Msg>()
                              .key(String(model.feedbackRevision))
                              .attrs({
                                d:
                                  model.result === 'error'
                                    ? 'M9 9L15 15M15 9L9 15'
                                    : 'M6 12L10 16L18 8',
                                pathLength: '1',
                              }),
                          ),
                      ),
                    ),
                ],
              }),
          }),
          h.span
            .class('sr-only')
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .children(model.shown ? label : ''),
        );
    return h.div
      .class('ff-code-block', props.className)
      .attrs({
        'data-size': props.size ?? 'default',
        'data-radius': props.radius ?? 'rounded',
        'data-wrap': String(!!props.wrap),
        'data-hide-header': String(!!props.hideHeader),
      })
      .children(
        props.hideHeader
          ? h.div.key('floating').class('ff-code-floating-copy').children(copy())
          : h.div
              .key('header')
              .class('ff-code-header')
              .children(
                h.span.class('ff-code-heading').children(props.title ?? props.language ?? ''),
                copy(),
              ),
        ScrollArea(h, {
          orientation: 'both',
          radius: props.radius,
          viewportClassName: props.maxHeight
            ? 'ff-code-viewport ff-scroll-fade'
            : 'ff-code-viewport ff-scroll-fade-x',
          style: props.maxHeight ? `--code-max-height:${props.maxHeight}px` : undefined,
          children: [h.div.class('ff-code-body').children(h.slots.content)],
        }).key('scroll'),
      );
  },
});

export const CodeBlockView = CodeBlockNoDeps.pipe(Component.provide(WriteClipboard.layer));

/** The plain source, with line numbers when asked. */
export function PlainCode<Msg>(h: Html.H<Msg>, code: string, lineNumbers = false) {
  const lines = code.replace(/\n$/, '').split('\n');
  return h.pre.children(
    h.code.children(
      lineNumbers
        ? lines.map((line, i) =>
            h.span
              .key(String(i))
              .class('ff-code-line')
              .children(
                h.span
                  .class('ff-code-line-number')
                  .attr('aria-hidden', 'true')
                  .style({ width: `${String(lines.length).length}ch` })
                  .children(String(i + 1)),
                h.span.class('ff-code-line-text').children(line || '\n'),
              ),
          )
        : code,
    ),
  );
}

export interface CodeBlockOptions<Msg> extends CodeBlockProps {
  readonly key?: string;
  /** Highlighted content; the plain source when left out. */
  readonly children?: View.Children<Msg, Scope.Scope>;
  readonly lineNumbers?: boolean;
  readonly onCopied?: () => Msg;
}

export function CodeBlock<Msg>(h: Html.H<Msg>, options: CodeBlockOptions<Msg>) {
  const { key, children, lineNumbers, onCopied, ...props } = options;
  return CodeBlockView(h, {
    key,
    props,
    onEmit: { Copied: () => onCopied?.() },
    slots: { content: children ?? [PlainCode(h, props.code, lineNumbers)] },
  });
}
