import { Mount, UiSchema, type View } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Effect, Queue, Schema, Stream } from 'effect';
import { cn } from '../../../src/lib/utils';
import { Button } from '../button';
import { Icon } from '../icons';
import { mountAskUserQuestions, type FlowEvent } from '../../shared/ask-user-questions/behaviour';
import '../../shared/ask-user-questions/styles.css';

/** Validates trimmed free text on submit; a message blocks advancing. */
const Validate = Schema.declare(
  (u: unknown): u is (value: string) => string | null | undefined => typeof u === 'function',
);

/** Upstream's ShortcutChip, inverted on the primary button. */
const shortcutChip =
  'inline-flex items-center justify-center gap-0.5 px-1 min-w-[18px] h-[18px] text-[length:var(--fs-micro,11px)] leading-none font-sans bg-background/15 text-background';
/** The chip's corners per shape (upstream's shape.bg). */
const shortcutRadius = {
  rounded: 'rounded-lg',
  pill: 'rounded-[20px]',
  sharp: 'rounded-[1px]',
} as const;

export const QuestionOption = Schema.Struct({
  id: Schema.optional(Schema.String),
  title: Schema.String,
  description: Schema.optional(Schema.String),
});
/** One question of the flow (upstream's AskUserQuestions `questions`). */
export const Question = Schema.Struct({
  id: Schema.optional(Schema.String),
  title: Schema.String,
  options: Schema.optional(Schema.Array(QuestionOption)),
  multiSelect: Schema.optional(Schema.Boolean),
  allowOther: Schema.optional(Schema.Boolean),
  otherPlaceholder: Schema.optional(Schema.String),
  skippable: Schema.optional(Schema.Boolean),
  nextLabel: Schema.optional(Schema.String),
  layout: Schema.optional(Schema.String),
  chipPosition: Schema.optional(Schema.String),
  freeText: Schema.optional(Schema.Boolean),
  freeTextMultiline: Schema.optional(Schema.Boolean),
  freeTextPlaceholder: Schema.optional(Schema.String),
  freeTextValidate: Schema.optional(Validate),
});
export type Question = typeof Question.Type;

export const Answer = Schema.Struct({
  questionId: Schema.String,
  selectedIds: Schema.Array(Schema.String),
  otherText: Schema.optionalKey(Schema.String),
  skipped: Schema.optionalKey(Schema.Boolean),
});
export type Answer = typeof Answer.Type;
const Answers = Schema.Record(Schema.String, Answer);
type Answers = typeof Answers.Type;

export const questionKey = (question: Question, index: number): string =>
  question.id ?? `q-${index}`;
export const optionKey = (option: typeof QuestionOption.Type, index: number): string =>
  option.id ?? `o-${index}`;

export const AskUserQuestionsProps = Schema.Struct({
  id: Schema.String,
  questions: Schema.Array(Question),
  /** Controls the visible question; left out, the flow keeps its own. */
  currentIndex: Schema.optional(Schema.Number),
  /** Controls the answers; left out, the flow keeps its own. */
  answers: Schema.optional(Answers),
  defaultCurrentIndex: Schema.optional(Schema.Number),
  defaultAnswers: Schema.optional(Answers),
  skipLabel: Schema.optional(Schema.String),
  size: Schema.optional(Schema.Literals(['default', 'compact'])),
  radius: Schema.optional(Schema.Literals(['rounded', 'pill', 'sharp'])),
  className: Schema.optional(Schema.String),
  icons: Schema.optional(Schema.String),
});
export type AskUserQuestionsProps = typeof AskUserQuestionsProps.Type;

const AskUserQuestionsMessage = UiSchema.TaggedEnum({
  ClickedOption: { value: Schema.String },
  UpdatedText: { value: Schema.String },
  ClickedBack: {},
  ClickedSkip: {},
  /** Continue or Finish, ⌘↵, or Enter in a single-line field. */
  RequestedSubmit: {},
});
type AskUserQuestionsMessage = typeof AskUserQuestionsMessage.Type;

export const AskUserQuestionsEvents = UiSchema.TaggedEnum({
  RequestedAnswers: { answers: Answers },
  RequestedIndex: { index: Schema.Number },
  /** A question was skipped (upstream's onSkip). */
  Skipped: { questionId: Schema.String, index: Schema.Number },
  /** The last question was answered or skipped: answers by question id. */
  Completed: { answers: Answers },
});

/** The morphing height, hover spotlight, autosizing fields and keyboard. */
export const RunFlow = Mount.makeStream('RunFlow', { args: {} }, (root: HTMLElement) =>
  Stream.callback<FlowEvent>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => mountAskUserQuestions(root, (event) => Queue.offerUnsafe(queue, event))),
      (cleanup) => Effect.sync(cleanup),
    ),
  ),
);
const flowMessage = (event: FlowEvent): AskUserQuestionsMessage =>
  event._tag === 'Chose'
    ? AskUserQuestionsMessage.ClickedOption({ value: event.value })
    : event._tag === 'Submitted'
      ? AskUserQuestionsMessage.RequestedSubmit()
      : event._tag === 'WentBack'
        ? AskUserQuestionsMessage.ClickedBack()
        : AskUserQuestionsMessage.ClickedSkip();

const clamp = (step: number, questions: readonly Question[]) =>
  Math.max(0, Math.min(step, Math.max(0, questions.length - 1)));

/** AskUserQuestions: one question at a time in a card that morphs between
 * heights: numbered option rows or a free-text field, an optional "something
 * else" field, and Back, Skip and Continue in the footer. Re-key it to replay. */
export const AskUserQuestions = Html.component({
  name: 'AskUserQuestions',
  props: AskUserQuestionsProps,
  model: Schema.Struct({
    step: Schema.Number,
    answers: Answers,
    error: Schema.String,
    /** The question the error belongs to; moving on clears it. */
    errorStep: Schema.Number,
  }),
  message: AskUserQuestionsMessage,
  events: AskUserQuestionsEvents,
}).make({
  init: ({ props }) => ({
    step: props.defaultCurrentIndex ?? 0,
    answers: props.defaultAnswers ?? {},
    error: '',
    errorStep: -1,
  }),
  update: ($, message) => {
    const props = $.props;
    const E = AskUserQuestionsEvents;
    const questions = props.questions;
    const step = clamp(props.currentIndex ?? $.model.step, questions);
    const question = questions[step];
    if (!question) return $.model;
    const questionId = questionKey(question, step);
    const answers = props.answers ?? $.model.answers;
    const current: Answer = answers[questionId] ?? { questionId, selectedIds: [] };
    const write = (patch: Partial<Answer>): Answers => {
      const answer: { -readonly [K in keyof Answer]: Answer[K] } = {
        ...current,
        ...patch,
        questionId,
      };
      if (answer.otherText === undefined) delete answer.otherText;
      return { ...answers, [questionId]: answer };
    };
    const commit = (next: Answers, patch: { error?: string } = {}) =>
      $.evolve({
        answers: props.answers === undefined ? next : $.model.answers,
        error: patch.error ?? '',
        errorStep: patch.error ? step : -1,
      }).emit(E.RequestedAnswers({ answers: next }));
    const moveTo = (index: number, base = $.evolve({})) =>
      base
        .evolve(props.currentIndex === undefined ? { step: index, error: '', errorStep: -1 } : {})
        .emit(E.RequestedIndex({ index }));
    const advance = (next: Answers, base: ReturnType<typeof commit>) =>
      step < questions.length - 1
        ? moveTo(step + 1, base)
        : base.emit(E.Completed({ answers: next }));
    return AskUserQuestionsMessage.match(message, {
      UpdatedText: ({ value }) => commit(write({ otherText: value, skipped: false })),
      ClickedBack: () => (step > 0 ? moveTo(step - 1) : $.model),
      ClickedSkip: () => {
        if (question.skippable === false || questions.length <= 1) return $.model;
        const next = write({ skipped: true });
        return advance(next, commit(next).emit(E.Skipped({ questionId, index: step })));
      },
      ClickedOption: ({ value }) => {
        if (!question.options?.some((option, index) => optionKey(option, index) === value))
          return $.model;
        const selected = new Set(question.multiSelect ? current.selectedIds : []);
        if (question.multiSelect && selected.has(value)) selected.delete(value);
        else selected.add(value);
        const next = write({
          selectedIds: [...selected],
          ...(!question.multiSelect ? { otherText: current.otherText || undefined } : {}),
          skipped: false,
        });
        return question.multiSelect ? commit(next) : advance(next, commit(next));
      },
      RequestedSubmit: () => {
        if (question.multiSelect && !question.freeText) {
          if (!current.selectedIds.length && !(current.otherText ?? '').trim()) return $.model;
          return advance(answers, $.evolve({}));
        }
        const text = (current.otherText ?? '').trim();
        if (!text) return $.model;
        const error = question.freeText ? question.freeTextValidate?.(text) : undefined;
        if (error) return $.evolve({ error, errorStep: step });
        const next = write({ otherText: text, skipped: false });
        return advance(next, commit(next));
      },
    });
  },
  view: (h, model) => {
    const props = h.props;
    type Msg = AskUserQuestionsMessage;
    const M = AskUserQuestionsMessage;
    const questions = props.questions;
    const step = clamp(props.currentIndex ?? model.step, questions);
    const q = questions[step];
    if (!q) return h.div;
    const questionId = questionKey(q, step);
    const answers = props.answers ?? model.answers;
    const answer = answers[questionId] ?? { questionId, selectedIds: [] };
    const selected = answer.selectedIds;
    const text = answer.otherText ?? '';
    const error = model.errorStep === step ? model.error : '';
    const key = props.id;
    const compact = props.size === 'compact';
    const arrow = (left = false) =>
      Icon<Msg>(left ? 'arrow-left' : 'arrow-right', props.icons).attrs({
        width: '14',
        height: '14',
        'stroke-width': '2',
      });
    const field = (free: boolean) =>
      h.textarea
        .key(`${questionId}-field`)
        .class('auq-textarea')
        .attrs({
          rows: '1',
          'data-auq-field': free ? 'free' : 'other',
          'data-multiline': String(!free || q.freeTextMultiline !== false),
          'aria-label': free ? q.title : (q.otherPlaceholder ?? 'Describe in your own words'),
          placeholder: free
            ? (q.freeTextPlaceholder ?? 'Type your answer…')
            : (q.otherPlaceholder ?? 'Describe in your own words…'),
          'aria-invalid': String(!!error),
          'aria-describedby': error ? `${key}-error` : undefined,
        })
        .value(text)
        .on('input', ({ value }) => M.UpdatedText({ value }));
    const showBack = step > 0 && questions.length > 1;
    const showSkip = questions.length > 1 && q.skippable !== false;
    const showSubmit = q.multiSelect || q.freeText;
    const showFooter = showBack || showSkip || showSubmit;
    const footerButton = (
      name: 'back' | 'skip' | 'submit',
      label: string,
      primary = false,
      disabled = false,
    ) =>
      Button(h, {
        variant: primary ? 'primary' : 'ghost',
        size: 'compact',
        radius: props.radius ?? 'rounded',
        disabled,
        onPress:
          name === 'back'
            ? M.ClickedBack()
            : name === 'skip'
              ? M.ClickedSkip()
              : M.RequestedSubmit(),
        leadingIcon: name === 'back' ? arrow(true) : undefined,
        // Skip's → hints at the ArrowRight key (desktop only, as upstream).
        trailingIcon:
          name === 'skip' ? h.span.class('auq-skip-arrow').children(arrow()) : undefined,
        children: primary
          ? [
              h.span.class('auq-submit-label').children(
                label,
                h.span
                  .class('auq-submit-shortcut')
                  .attr('aria-hidden', 'true')
                  .children(
                    // Upstream's ShortcutChip: one chip for ⌘↵ (⌃↵ off macOS).
                    h.kbd.class(shortcutChip, shortcutRadius[props.radius ?? 'rounded']).children(
                      // One flex item, as upstream's adjacent text runs are.
                      h.span.children(h.span.attr('data-auq-modifier', '').children('⌃'), '↵'),
                    ),
                  ),
              ),
            ]
          : [label],
      })
        .key(name)
        .attr('data-auq-action', name);
    const weight = (active: boolean) => `'wght' ${active ? 550 : 400},'opsz' ${active ? 18 : 14}`;
    const title = (label: string, active: boolean) =>
      h.span.class('auq-option-label').children(
        h.span
          .class('col-start-1 row-start-1 invisible')
          .attr('aria-hidden', 'true')
          .style({ fontVariationSettings: "'wght' 550,'opsz' 18" })
          .children(label),
        h.span
          .class('col-start-1 row-start-1 auq-option-title')
          .style({ fontVariationSettings: weight(active) })
          .children(label),
      );
    const options = q.options ?? [];
    const tabStop = Math.max(
      0,
      options.findIndex((option, index) => selected.includes(optionKey(option, index))),
    );
    const chipSlot = <C extends View.Children<Msg>>(content: C) =>
      h.span.class('auq-chip-slot').attr('aria-hidden', 'true').children(content);
    const rows = options.map((option, i) => {
      const optionId = optionKey(option, i);
      const checked = selected.includes(optionId);
      const nextOption = options[i + 1];
      const joinsNext = checked && !!nextOption && selected.includes(optionKey(nextOption, i + 1));
      const chip = () =>
        chipSlot([
          h.span
            .class('auq-chip', q.multiSelect ? 'auq-checkbox' : undefined)
            .children(String(i + 1)),
          !q.multiSelect && q.chipPosition !== 'left'
            ? h.span.class('auq-arrow').children(arrow())
            : null,
        ]);
      return h.div
        .key(optionId)
        .class(
          'auq-option',
          q.layout === 'stacked' ? 'auq-stacked' : undefined,
          q.chipPosition === 'left' ? 'auq-chip-left' : undefined,
        )
        .attrs({
          role: q.multiSelect ? 'checkbox' : 'radio',
          'aria-checked': String(checked),
          tabindex: i === tabStop ? '0' : '-1',
          'data-auq-option': optionId,
          'data-joins-next': joinsNext ? '' : undefined,
        })
        .on('click', M.ClickedOption({ value: optionId }))
        .children(
          q.chipPosition === 'left' ? chip().key('chip-left') : null,
          h.span
            .key('body')
            .class('auq-option-body')
            .children(
              title(option.title, checked),
              option.description
                ? h.span
                    .class('auq-description text-muted-foreground')
                    .children(
                      q.layout === 'stacked' ? option.description : ' ' + option.description,
                    )
                : null,
            ),
          q.chipPosition !== 'left'
            ? chip().key('chip')
            : !q.multiSelect
              ? chipSlot([h.span.class('auq-arrow').children(arrow())]).key('arrow')
              : null,
        );
    });
    const other = q.allowOther
      ? h.div
          .key('other')
          .class('auq-other')
          .attr('data-filled', String(!!text))
          .children(
            field(false),
            q.multiSelect || !text.trim()
              ? chipSlot([
                  h.span
                    .class('auq-chip', q.multiSelect ? 'auq-checkbox' : undefined)
                    .children(String(options.length + 1)),
                ]).key('chip')
              : null,
            !q.multiSelect && text.trim()
              ? h.button
                  .key('submit')
                  .class('auq-other-submit')
                  .attrs({ type: 'button', 'aria-label': 'Submit other answer' })
                  .on('click', M.RequestedSubmit())
                  .children(arrow())
              : null,
          )
      : null;
    return h.div
      .key(key)
      .class(
        cn(
          'auq-flow relative w-full max-w-[520px] overflow-hidden bg-card border border-border rounded-xl',
          props.className,
        ),
      )
      .attrs({
        'data-size': compact ? 'compact' : 'default',
        'data-radius': props.radius ?? 'rounded',
        'data-auq-step': JSON.stringify([questionId, step, 0, !!q.freeText]),
        'data-auq-multi': String(!!q.multiSelect),
      })
      .onMount(RunFlow({}).pipe(Mount.map(flowMessage)))
      .children(
        h.div
          .class('auq-header', compact ? 'auq-compact' : undefined)
          // Separate text runs, as upstream's JSX renders them: each run shapes
          // on its own, which sets the digits' kerning.
          .children(
            h.span.children(
              // Effect UI merges adjacent text into one node, so each run
              // gets an element to keep upstream's shaping.
              ['Question ', String(step + 1), ' of ', String(questions.length)].map((run, index) =>
                h.span.key(String(index)).children(run),
              ),
            ),
          ),
        h.div
          .class('auq-morph')
          .attr('data-auq-morph', '')
          .children(
            h.div
              .class('auq-body', showFooter ? 'auq-with-footer' : undefined)
              .attr('data-auq-body', '')
              .children(
                h.div
                  .key(questionId)
                  .class('flex flex-col gap-2')
                  .children(
                    h.h3
                      .class('auq-title text-foreground')
                      .style({ fontVariationSettings: "'wght' 550,'opsz' 18" })
                      .children(q.title),
                    q.freeText
                      ? h.div
                          .key('free')
                          .class(
                            'auq-free-field',
                            q.freeTextMultiline === false ? 'auq-single-line' : undefined,
                          )
                          .attr('data-filled', String(!!text))
                          .children(field(true))
                      : h.div
                          .key(questionId + '-rows')
                          .class('auq-options relative flex flex-col -mx-3')
                          .attrs({
                            role: q.multiSelect ? 'group' : 'radiogroup',
                            'aria-label': q.title,
                          })
                          .children(rows, other),
                  ),
              ),
          ),
        showFooter
          ? h.div
              .key('footer')
              .class('auq-footer')
              .children(
                h.div
                  .class('auq-footer-left')
                  .children(
                    showBack ? footerButton('back', 'Back') : null,
                    error
                      ? h.span
                          .key('error')
                          .id(`${key}-error`)
                          .class('auq-error text-destructive')
                          .attr('role', 'alert')
                          .children(error)
                      : null,
                  ),
                h.div
                  .class('flex items-center gap-2')
                  .children(
                    showSkip ? footerButton('skip', props.skipLabel ?? 'Skip') : null,
                    showSubmit
                      ? footerButton(
                          'submit',
                          q.nextLabel ?? (step === questions.length - 1 ? 'Finish' : 'Continue'),
                          true,
                          !text.trim() && (!selected.length || !!q.freeText),
                        )
                      : null,
                  ),
              )
          : null,
      );
  },
});
