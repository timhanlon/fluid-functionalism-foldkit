import { Command, Component, Mount, UiSchema, type View } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Effect, Queue, Schema, Stream, type Scope } from 'effect';
import { cn } from '../../../src/lib/utils';
import { Button } from '../button';
import { FileThumbnail } from '../file-thumbnail';
import { Icon } from '../icons';
import type { IconName } from '../../shared/icons/catalog';
import { KeyCap } from '../key-cap';
import { shapeClass, shapeRadius } from '../../shared/shape';
import { Tooltip } from '../tooltip';
import { TooltipGroup } from '../tooltip/group';
import { mountInputMessage } from '../../shared/input-message/behaviour';
import {
  addFiles,
  buttonMode,
  canSend,
  defaultAccept,
  isBusy,
  suggestionsOpen,
  supportsQueue,
} from '../../shared/input-message/logic';
import { QueuedMessage, Status } from '../../shared/input-message/queued';
import '../../../src/fluid-hover/styles.css';
import '../../shared/input-message/styles.css';

export { addFiles, defaultAccept, isBusy, QueuedMessage, Status };

/** Release the next queued message on a parent-owned status change: from
 * busy or error to idle or ready, one item leaves the queue to be sent.
 * Error parks the queue; clearing it releases one item, never the backlog.
 * Pass `announcement` to the composer's `live` prop. */
export function releaseOnStatusChange(
  queue: readonly QueuedMessage[],
  previous: Status | undefined,
  status: Status | undefined,
): {
  readonly queue: readonly QueuedMessage[];
  readonly sent?: QueuedMessage;
  readonly announcement?: string;
} {
  const released =
    (isBusy(previous) || previous === 'error') && (status === 'idle' || status === 'ready');
  const [next, ...rest] = queue;
  return released && next
    ? {
        queue: rest,
        sent: next,
        announcement: `Message sent.${rest.length ? ` ${rest.length} still queued.` : ''}`,
      }
    : { queue };
}

export const FluidInputMessageProps = Schema.Struct({
  id: Schema.String,
  value: Schema.String,
  /** Present enables attachments: the picker, drop and preview row. */
  files: Schema.optional(Schema.Array(Schema.File)),
  accept: Schema.optional(Schema.String),
  maxFiles: Schema.optional(Schema.Number),
  status: Schema.optional(Status),
  queue: Schema.optional(Schema.Array(QueuedMessage)),
  history: Schema.optional(Schema.Array(Schema.String)),
  suggestions: Schema.optional(Schema.Array(Schema.String)),
  placeholderSuggestion: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean),
  /** Politely announced, such as releaseOnStatusChange's announcement. */
  live: Schema.optional(Schema.String),
});
export type FluidInputMessageProps = typeof FluidInputMessageProps.Type;

const FluidInputMessageMessage = UiSchema.TaggedEnum({
  TypedField: { value: Schema.String },
  /** A key the field's handler claimed: suggestions, Tab fill, Enter. */
  PressedFieldKey: { key: Schema.String },
  /** History recall, from the runtime, which alone can see the caret line. */
  SteppedHistory: { step: Schema.Literals([-1, 1]) },
  ClickedSend: {},
  ClickedStop: {},
  HoveredSuggestion: { index: Schema.Number },
  ClickedSuggestion: { index: Schema.Number },
  BlurredField: {},
  ChoseFiles: { files: Schema.Array(Schema.File) },
  ClickedRemoveFile: { index: Schema.Number },
  RequestedEditQueued: { id: Schema.String },
  ClickedRemoveQueued: { id: Schema.String },
  PressedMoveQueued: { id: Schema.String, step: Schema.Literals([-1, 1]) },
  EnteredDropZone: {},
  LeftDropZone: {},
  DroppedFiles: { files: Schema.Array(Schema.File) },
  ClickedAttach: { accept: Schema.NullOr(Schema.String) },
});
type FluidInputMessageMessage = typeof FluidInputMessageMessage.Type;

export const FluidInputMessageEvents = UiSchema.TaggedEnum({
  RequestedValue: { value: Schema.String },
  RequestedFiles: { files: Schema.Array(Schema.File) },
  /** A submit while idle: the consumer sends it and clears the draft. */
  Submitted: { value: Schema.String, files: Schema.Array(Schema.File) },
  RequestedQueue: { queue: Schema.Array(QueuedMessage) },
  /** A queued item returns to the composer, replacing the draft. */
  RequestedEdit: {
    value: Schema.String,
    files: Schema.Array(Schema.File),
    queue: Schema.Array(QueuedMessage),
  },
  RequestedStop: {},
});

/** Focus the field with the caret at the end, after a fill or recall. */
export const FocusField = Command.make('FocusField', { args: { id: Schema.String } }, ({ id }) =>
  Effect.callback<typeof Component.noop>((resume) => {
    // A host without a document, such as a test's, has nothing to focus.
    if (typeof requestAnimationFrame === 'undefined') {
      resume(Effect.succeed(Component.noop));
      return;
    }
    // The next frame: the fill's value has been written by then.
    const frame = requestAnimationFrame(() => {
      const field = document.getElementById(id);
      if (field instanceof HTMLTextAreaElement) {
        field.focus();
        field.setSelectionRange(field.value.length, field.value.length);
      }
      resume(Effect.succeed(Component.noop));
    });
    return Effect.sync(() => cancelAnimationFrame(frame));
  }),
);

/** Open the native picker, optionally narrowed (such as "image/*") just for
 * this press, as upstream's openFilePicker(acceptOverride). */
export const ClickFileInput = Command.make(
  'ClickFileInput',
  { args: { id: Schema.String, accept: Schema.NullOr(Schema.String) } },
  ({ id, accept }) =>
    Effect.sync(() => {
      const input = typeof document === 'undefined' ? null : document.getElementById(id);
      if (input instanceof HTMLInputElement) {
        const original = input.accept;
        if (accept) input.accept = accept;
        input.click();
        if (accept) queueMicrotask(() => (input.accept = original));
      }
      return Component.noop;
    }),
);

type RuntimeEvent =
  | { readonly _tag: 'Hovered'; readonly index: number }
  | { readonly _tag: 'Stepped'; readonly step: -1 | 1 };

/** The composer's visuals: autosize, regions, the suggestion hover and the
 * history recall that needs the caret line. */
export const DrawComposer = Mount.makeStream('DrawComposer', { args: {} }, (root: HTMLElement) =>
  Stream.callback<RuntimeEvent>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() =>
        mountInputMessage(
          root,
          (index) => Queue.offerUnsafe(queue, { _tag: 'Hovered', index }),
          (step) => Queue.offerUnsafe(queue, { _tag: 'Stepped', step }),
        ),
      ),
      (cleanup) => Effect.sync(cleanup),
    ),
  ),
);
const runtimeMessage = (event: RuntimeEvent): FluidInputMessageMessage =>
  event._tag === 'Hovered'
    ? FluidInputMessageMessage.HoveredSuggestion({ index: event.index })
    : FluidInputMessageMessage.SteppedHistory({ step: event.step });

const fieldId = (id: string) => `${id}-field`;
const inputId = (id: string) => `${id}-drop`;

/** A chat composer's state, as upstream's InputMessage. The consumer owns
 * the draft, files, queue and status; this owns history recall, the
 * suggestion highlight, the drop state and the release announcement. */
export const FluidInputMessage = Html.component({
  name: 'FluidInputMessage',
  props: FluidInputMessageProps,
  model: Schema.Struct({
    /** Readline-style recall: the history entry shown, or null while drafting. */
    historyIndex: Schema.NullOr(Schema.Number),
    draftBeforeHistory: Schema.String,
    /** The highlighted suggestion; focus stays in the field. */
    activeSuggestion: Schema.NullOr(Schema.Number),
    /** Keyboard moves never follow the pointer. */
    suggestionSource: Schema.Literals(['keyboard', 'pointer']),
    dragOver: Schema.Boolean,
    nextQueueId: Schema.Number,
  }),
  message: FluidInputMessageMessage,
  events: FluidInputMessageEvents,
}).make({
  init: () => ({
    historyIndex: null,
    draftBeforeHistory: '',
    activeSuggestion: null,
    suggestionSource: 'keyboard' as const,
    dragOver: false,
    nextQueueId: 0,
  }),
  update: ($, message) => {
    const options = $.props;
    const model = $.model;
    const M = FluidInputMessageMessage;
    const E = FluidInputMessageEvents;
    const focus = FocusField.make({ id: fieldId(options.id) });
    const suggestions = options.suggestions ?? [];
    const fill = (text: string) =>
      $.evolve({ activeSuggestion: null, historyIndex: null })
        .run(focus)
        .emit(E.RequestedValue({ value: text }));
    const send = () => {
      if (!canSend(options)) return $.model;
      const text = options.value.trim();
      const files = options.files ?? [];
      // Busy submissions snapshot the draft; the consumer clears it on RequestedQueue.
      if (isBusy(options.status) && supportsQueue(options)) {
        let serial = model.nextQueueId;
        while (options.queue?.some((item) => item.id === `${options.id}-q${serial}`)) serial++;
        const item = { id: `${options.id}-q${serial}`, text, files: [...files] };
        return $.evolve({ historyIndex: null, nextQueueId: serial + 1 })
          .run(focus)
          .emit(E.RequestedQueue({ queue: [...(options.queue ?? []), item] }));
      }
      return $.evolve({ historyIndex: null }).emit(E.Submitted({ value: text, files: [...files] }));
    };
    return M.match(message, {
      TypedField: ({ value }) =>
        $.evolve({ historyIndex: null, activeSuggestion: null }).emit(E.RequestedValue({ value })),
      PressedFieldKey: ({ key }) => {
        const active = model.activeSuggestion;
        if (suggestionsOpen(options)) {
          if (key === 'ArrowDown')
            return $.evolve({
              activeSuggestion: active === null ? 0 : Math.min(active + 1, suggestions.length - 1),
              suggestionSource: 'keyboard',
            });
          if (active !== null && key === 'ArrowUp')
            return $.evolve({
              activeSuggestion: active === 0 ? null : active - 1,
              suggestionSource: 'keyboard',
            });
          if (active !== null && key === 'Enter') return fill(suggestions[active] ?? '');
          if (active !== null && key === 'Escape') return $.evolve({ activeSuggestion: null });
        }
        if (key === 'Tab' && options.placeholderSuggestion && options.value === '')
          return fill(options.placeholderSuggestion);
        if (key === 'Enter') return send();
        return $.model;
      },
      SteppedHistory: ({ step }) => {
        const history = options.history ?? [];
        if (step === -1) {
          const start = model.historyIndex ?? history.length;
          if (start <= 0) return $.model;
          const index = start - 1;
          return $.evolve({
            historyIndex: index,
            draftBeforeHistory:
              model.historyIndex === null ? options.value : model.draftBeforeHistory,
          })
            .run(focus)
            .emit(E.RequestedValue({ value: history[index] ?? '' }));
        }
        if (model.historyIndex === null) return $.model;
        const index = model.historyIndex + 1;
        const past = index >= history.length;
        return $.evolve({ historyIndex: past ? null : index })
          .run(focus)
          .emit(
            E.RequestedValue({ value: past ? model.draftBeforeHistory : (history[index] ?? '') }),
          );
      },
      ClickedSend: send,
      ClickedStop: () => $.emit(E.RequestedStop()),
      HoveredSuggestion: ({ index }) => {
        // -1: the pointer left the list, which clears the highlight, as upstream.
        if (index < 0)
          return model.activeSuggestion === null || model.suggestionSource === 'keyboard'
            ? $.model
            : $.evolve({ activeSuggestion: null });
        return model.activeSuggestion === index && model.suggestionSource === 'pointer'
          ? $.model
          : $.evolve({ activeSuggestion: index, suggestionSource: 'pointer' });
      },
      ClickedSuggestion: ({ index }) => fill(suggestions[index] ?? ''),
      BlurredField: () =>
        model.activeSuggestion === null ? $.model : $.evolve({ activeSuggestion: null }),
      ChoseFiles: ({ files }) => {
        const next = addFiles(options, files);
        return next ? $.emit(E.RequestedFiles({ files: [...next] })) : $.model;
      },
      ClickedRemoveFile: ({ index }) =>
        options.files
          ? $.emit(E.RequestedFiles({ files: options.files.filter((_, i) => i !== index) }))
          : $.model,
      RequestedEditQueued: ({ id }) => {
        const queue = options.queue ?? [];
        const item = queue.find((entry) => entry.id === id);
        if (!item || !supportsQueue(options)) return $.model;
        // Silent replace: the item leaves the queue and overwrites the draft.
        const files = options.files
          ? options.maxFiles === undefined
            ? item.files
            : item.files.slice(0, options.maxFiles)
          : [];
        return $.evolve({ historyIndex: null })
          .run(focus)
          .emit(
            E.RequestedEdit({
              value: item.text,
              files: [...files],
              queue: queue.filter((entry) => entry.id !== item.id),
            }),
          );
      },
      ClickedRemoveQueued: ({ id }) =>
        $.emit(
          E.RequestedQueue({ queue: (options.queue ?? []).filter((entry) => entry.id !== id) }),
        ),
      PressedMoveQueued: ({ id, step }) => {
        const queue = [...(options.queue ?? [])];
        const from = queue.findIndex((entry) => entry.id === id);
        const to = from + step;
        if (from < 0 || to < 0 || to >= queue.length) return $.model;
        [queue[from], queue[to]] = [queue[to]!, queue[from]!];
        return $.emit(E.RequestedQueue({ queue }));
      },
      EnteredDropZone: () => $.evolve({ dragOver: true }),
      LeftDropZone: () => $.evolve({ dragOver: false }),
      DroppedFiles: ({ files }) => {
        const next = options.disabled ? undefined : addFiles(options, files);
        const step = $.evolve({ dragOver: false });
        return next ? step.emit(E.RequestedFiles({ files: [...next] })) : step;
      },
      ClickedAttach: ({ accept }) =>
        $.run(ClickFileInput.make({ id: inputId(options.id), accept })),
    });
  },
  parts: (p, model) => {
    const props = p.props;
    const M = FluidInputMessageMessage;
    const open = suggestionsOpen(props);
    const active = open ? model.activeSuggestion : null;
    const dragging = model.dragOver && props.files !== undefined;
    const ghost = !!props.placeholderSuggestion && props.value === '' && !dragging;
    const history = props.history ?? [];
    const historyStart = model.historyIndex ?? history.length;
    const dropEnabled = !props.disabled && props.files !== undefined;
    return {
      id: props.id,
      fieldId: fieldId(props.id),
      inputId: inputId(props.id),
      listId: `${props.id}-suggestions`,
      ghostId: `${props.id}-ghost`,
      live: props.live ?? '',
      open,
      active,
      dragging,
      ghost,
      historyUp: history.length > 0 && historyStart > 0 && !(open && active !== null),
      historyDown: history.length > 0 && model.historyIndex !== null && !open,
      root: p.part('div', (b) => {
        const drawn = b.onMount(DrawComposer({}).pipe(Mount.map(runtimeMessage)));
        return dropEnabled
          ? drawn
              .dropTarget({ accepts: ['Files'] })
              .on('dragenter', M.EnteredDropZone())
              .on('dragleave', M.LeftDropZone())
              .on('drop', ({ files }) => M.DroppedFiles({ files: [...files] }))
          : drawn;
      }),
      fileInput: p.part('input', (b) =>
        dropEnabled ? b.on('change', ({ files }) => M.ChoseFiles({ files: [...files] })) : b,
      ),
      field: p.part('textarea', (b) =>
        b
          .value(props.value)
          .on('input', ({ value }) => M.TypedField({ value }))
          .on('blur', M.BlurredField())
          .on(
            'keydown',
            ({ key, shift, alt, meta, ctrl, composing }) => {
              // An input method's Enter confirms its text; it never sends.
              if (composing) return undefined;
              const plain = !shift && !alt && !meta && !ctrl;
              if (
                open &&
                plain &&
                (key === 'ArrowDown' ||
                  (active !== null && ['ArrowUp', 'Enter', 'Escape'].includes(key)))
              )
                return M.PressedFieldKey({ key });
              if (key === 'Tab' && !shift && ghost) return M.PressedFieldKey({ key });
              if (key === 'Enter' && !shift) return M.PressedFieldKey({ key });
              return undefined;
            },
            { preventDefault: true },
          ),
      ),
      send: p.part('button', (b) => b.on('click', M.ClickedSend())),
      stop: p.part('button', (b) => b.on('click', M.ClickedStop())),
      suggestion: p.part('div', (b, index: number) =>
        b.on('click', M.ClickedSuggestion({ index })),
      ),
      removeFile: p.part('button', (b, index: number) =>
        b.on('click', M.ClickedRemoveFile({ index })),
      ),
      queued: p.part('div', (b, id: string) =>
        b
          .on('dblclick', M.RequestedEditQueued({ id }))
          .on(
            'keydown',
            ({ key, alt }) =>
              key === 'Enter' || key === 'F2'
                ? M.RequestedEditQueued({ id })
                : key === 'Delete' || key === 'Backspace'
                  ? M.ClickedRemoveQueued({ id })
                  : alt && (key === 'ArrowUp' || key === 'ArrowDown')
                    ? M.PressedMoveQueued({ id, step: key === 'ArrowUp' ? -1 : 1 })
                    : undefined,
            { preventDefault: true },
          ),
      ),
      removeQueued: p.part('button', (b, id: string) =>
        b.on('click', M.ClickedRemoveQueued({ id })),
      ),
      /** Opens the file picker, narrowed to `accept` for this press when given. */
      attach: p.part('button', (b, accept?: string) =>
        b.on('click', M.ClickedAttach({ accept: accept ?? null })),
      ),
    };
  },
});

export type InputMessageParts = Component.Headless.Parts<typeof FluidInputMessage>;
type Children<Msg> = View.Children<Msg, Scope.Scope>;

export interface InputMessageOptions<Msg> {
  readonly key?: string;
  readonly props: FluidInputMessageProps;
  readonly onValue: (value: string) => Msg;
  readonly onFiles?: (files: readonly File[]) => Msg;
  readonly onSubmit: (value: string, files: readonly File[]) => Msg;
  readonly onQueue?: (queue: readonly QueuedMessage[]) => Msg;
  readonly onEdit?: (edit: {
    readonly value: string;
    readonly files: readonly File[];
    readonly queue: readonly QueuedMessage[];
  }) => Msg;
  readonly onStop?: () => Msg;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly icons?: string;
  readonly placeholder?: string;
  /** Bottom-left actions, such as an attach button drawn with `composer.attach`. */
  readonly leftSlot?: (composer: InputMessageParts) => Children<Msg>;
  /** Bottom-right actions, before the send button. */
  readonly rightSlot?: (composer: InputMessageParts) => Children<Msg>;
  readonly minRows?: number;
  readonly maxRows?: number;
  /** Clicking the surrounding container focuses the field. Defaults to true. */
  readonly clickToFocus?: boolean;
  readonly sendLabel?: string;
  /** Side of each attachment tile in pixels. Defaults to 80. */
  readonly filePreviewSize?: number;
  /** The send button becomes Stop while submitted or streaming with an empty draft. */
  readonly stoppable?: boolean;
  /** Render the built-in queue rows above the field. Defaults to true. */
  readonly showQueue?: boolean;
  readonly ariaLabel?: string;
  readonly className?: string;
}

const fileKey = (file: File) => `${file.name}-${file.size}-${file.lastModified}`;
const queueLabel = (item: QueuedMessage) =>
  item.text || `${item.files.length} attachment${item.files.length === 1 ? '' : 's'}`;

function Composer<Msg>(
  h: Html.H<Msg>,
  composer: InputMessageParts,
  options: InputMessageOptions<Msg>,
) {
  const { props } = options;
  const size = options.size ?? 'default';
  const files = props.files ?? [];
  const queue = props.queue ?? [];
  const suggestions = props.suggestions ?? [];
  const { open, active, dragging, ghost } = composer;
  const mode = buttonMode(props, !!options.stoppable);
  const clickToFocus = options.clickToFocus !== false && !props.disabled;
  const icon = (name: IconName) => Icon<Msg>(name, options.icons);
  const x = (px: number) =>
    h.span
      .class('ff-im-x')
      .style({ '--ff-im-x': `${px}px` })
      .children(icon('x'));
  const region = (
    name: string,
    isOpen: boolean,
    content: View.Content<Msg, Scope.Scope>,
    extraClass?: string,
  ) =>
    h.div
      .key(`region-${name}`)
      .class('ff-im-region', extraClass)
      .attrs({ 'data-im-region': name, 'data-open': isOpen ? '' : undefined })
      .children(content);
  const tiles = files.map((file, index) =>
    h.div
      .key(fileKey(file))
      .class('ff-im-tile')
      .attr('data-im-tile', fileKey(file))
      .children(
        FileThumbnail(h, {
          file,
          size: options.filePreviewSize ?? 80,
          radius: Math.max(0, shapeRadius(options.radius, 12, 24) - 8),
        }),
        Tooltip(h, {
          key: `${composer.id}-file-${fileKey(file)}`,
          props: { content: 'Remove', side: 'top', radius: options.radius },
          trigger: (element) =>
            composer
              .removeFile(element, index)
              .class('ff-im-tile-remove')
              .attrs({ type: 'button', 'aria-label': `Remove ${file.name}` })
              .children(x(12)),
        }),
      ),
  );
  const rows = queue.map((item, index) =>
    composer
      .queued(h.div, item.id)
      .key(item.id)
      .class('ff-im-queued')
      .attrs({
        'data-im-queued': item.id,
        tabindex: '0',
        'aria-label': `Queued message ${index + 1} of ${queue.length}: ${queueLabel(item)}`,
      })
      .children(
        item.files.length > 0
          ? h.span
              .key('files')
              .class('ff-im-queued-files')
              .children(icon('image'), item.text ? h.span(String(item.files.length)) : null)
          : null,
        h.span.key('label').class('ff-im-queued-label').children(queueLabel(item)),
        Tooltip(h, {
          key: `${composer.id}-queue-${item.id}`,
          props: { content: 'Remove', side: 'top', radius: options.radius },
          trigger: (element) =>
            composer
              .removeQueued(element, item.id)
              .class('ff-im-queued-remove')
              .attrs({ type: 'button', 'aria-label': `Remove queued message: ${queueLabel(item)}` })
              .children(x(13)),
        }),
      ),
  );
  const field = h.div
    .key('field')
    .class('ff-im-field-wrap')
    .children(
      composer
        .field(h.textarea)
        .id(composer.fieldId)
        .class('ff-im-field')
        .attrs({
          rows: String(options.minRows ?? 1),
          'aria-label': options.ariaLabel ?? 'Message',
          'aria-describedby': ghost ? composer.ghostId : undefined,
          'aria-activedescendant': active !== null ? `${composer.listId}-${active}` : undefined,
          placeholder: dragging
            ? 'Drop files here to add to chat'
            : props.placeholderSuggestion
              ? undefined
              : (options.placeholder ?? 'Ask me anything…'),
        })
        .disabled(!!props.disabled),
      ghost
        ? h.div
            .key('ghost')
            .class('ff-im-ghost')
            .attr('aria-hidden', 'true')
            .children(
              h.span
                .class('ff-im-ghost-line')
                .children(
                  h.span.class('ff-im-ghost-text').children(props.placeholderSuggestion!),
                  KeyCap(h, 'Tab', { className: 'ff-im-ghost-kbd' }),
                ),
            )
        : null,
      ghost
        ? h.span
            .key('ghost-text')
            .id(composer.ghostId)
            .class('sr-only')
            .children(
              `Suggested prompt: ${props.placeholderSuggestion}. Press Tab to fill the composer with it.`,
            )
        : null,
    );
  const send = Button(h, {
    element: (mode === 'stop' ? composer.stop(h.button) : composer.send(h.button)).attr(
      'data-im-mode',
      mode === 'stop' ? 'stop' : 'arrow',
    ),
    variant: 'primary',
    size: 'icon-compact',
    radius: options.radius,
    label:
      mode === 'stop' ? 'Stop' : mode === 'queue' ? 'Queue message' : (options.sendLabel ?? 'Send'),
    disabled: mode === 'stop' ? !!props.disabled : !canSend(props),
    className: 'ff-im-send',
    children: [
      mode === 'stop'
        ? h.span.key('stop').class('ff-im-send-glyph', 'ff-im-stop')
        : h.span.key('arrow').class('ff-im-send-glyph').children(icon('arrow-up')),
    ],
  }).key('send');
  return composer
    .root(h.div)
    .class(
      cn(
        'ff-input-message bg-surface-2 shadow-surface-2',
        shapeClass(options.radius, 'rounded-xl', 'rounded-3xl'),
        options.className,
      ),
    )
    .attrs({
      'data-size': size,
      'data-radius': options.radius ?? 'rounded',
      'data-click-to-focus': clickToFocus ? '' : undefined,
      'data-im-disabled': props.disabled ? '' : undefined,
      'data-min-rows': String(options.minRows ?? 1),
      'data-max-rows': String(options.maxRows ?? 8),
      // History recall needs the caret line, which only the runtime can see;
      // these flags say whether ↑ / ↓ would recall once the caret allows it.
      'data-history-up': composer.historyUp ? '' : undefined,
      'data-history-down': composer.historyDown ? '' : undefined,
      'data-drag-over': dragging ? '' : undefined,
      'data-disabled': props.disabled || props.files === undefined ? '' : undefined,
    })
    .children(
      props.files !== undefined
        ? composer
            .fileInput(h.input)
            .key('file-input')
            .id(composer.inputId)
            .class('sr-only')
            .attrs({
              type: 'file',
              multiple: props.maxFiles === undefined || props.maxFiles > 1 ? '' : undefined,
              accept: props.accept ?? defaultAccept,
              'aria-hidden': 'true',
              tabindex: '-1',
            })
            .value('')
            .disabled(!!props.disabled)
        : null,
      props.files !== undefined
        ? region(
            'files',
            files.length > 0,
            h.div
              .class('ff-im-files')
              .children(
                files.length > 0
                  ? TooltipGroup(h, { key: `${composer.id}-attachments`, children: tiles })
                  : null,
              ),
          )
        : null,
      supportsQueue(props) && options.showQueue !== false
        ? region(
            'queue',
            queue.length > 0,
            h.div.class('ff-im-queue').attr('data-im-queue', '').children(rows),
          )
        : null,
      field,
      h.div
        .key('footer')
        .class('ff-im-footer')
        .children(
          h.div.class('ff-im-slot', 'ff-im-slot-left').children(options.leftSlot?.(composer) ?? []),
          h.div
            .class('ff-im-slot', 'ff-im-slot-right')
            .children(options.rightSlot?.(composer) ?? [], send),
        ),
      suggestions.length > 0
        ? region(
            'suggestions',
            open,
            h.div
              .id(composer.listId)
              .class('ff-im-suggestions')
              .attrs({ role: 'listbox', 'aria-label': 'Suggested prompts' })
              .children(
                suggestions.map((text, index) =>
                  composer
                    .suggestion(h.div, index)
                    .key(`${text}-${index}`)
                    .id(`${composer.listId}-${index}`)
                    .class('ff-im-suggestion')
                    .attrs({
                      role: 'option',
                      'aria-selected': String(index === active),
                      'data-fluid-hover-index': String(index),
                      'data-active': index === active ? '' : undefined,
                    })
                    .children(
                      h.span.class('ff-im-suggestion-text').children(text),
                      index === 0 && active === null
                        ? h.span
                            .key('hint')
                            .class('ff-im-suggestion-hint')
                            .children(icon('arrow-down'))
                        : h.span
                            .key('enter')
                            .class('ff-im-suggestion-enter')
                            .attr('data-shown', index === active ? '' : undefined)
                            .children(icon('corner-down-left')),
                    ),
                ),
              ),
            'ff-im-suggestions-region',
          )
        : null,
      h.span
        .key('live')
        .class('sr-only')
        .attrs({ role: 'status', 'aria-live': 'polite' })
        .children(composer.live),
    );
}

/** A chat composer, as upstream's InputMessage: an auto-growing field, an
 * action bar with consumer slots and a send, queue or stop button, optional
 * attachments (picker and drop), a reorderable queue while a response
 * streams, readline-style history, and suggested prompts. */
export function InputMessage<Msg>(h: Html.H<Msg>, options: InputMessageOptions<Msg>) {
  return FluidInputMessage(h, {
    key: options.key,
    props: options.props,
    onEmit: {
      RequestedValue: ({ value }) => options.onValue(value),
      RequestedFiles: ({ files }) => options.onFiles?.(files),
      Submitted: ({ value, files }) => options.onSubmit(value, files),
      RequestedQueue: ({ queue }) => options.onQueue?.(queue),
      RequestedEdit: (edit) => options.onEdit?.(edit),
      RequestedStop: () => options.onStop?.(),
    },
    view: (composer) => Composer(h, composer, options),
  });
}
