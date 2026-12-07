import { shiftNavigation } from './keyboard';
import * as style from '../../shared/slider/classes';
import { Slider as Primitive } from '@foldkit/ui';
import { Option } from 'effect';
import { Mount, Submodel } from 'foldkit';
import { Model, Message, type Value } from './range-state';
import * as Scalar from './state';
import { nearestIndex } from '../../shared/slider/values';
import { valueView } from './value';
import { Mounted } from './runtime';
import type { Props as ScalarProps } from './index';

export { Model, Message, OutMessage, init, update, subscriptions, type Value } from './range-state';
export interface Props extends Omit<ScalarProps, 'value' | 'size' | 'variant'> {
  readonly value: Value;
}
interface ThumbProps {
  readonly value: number;
  readonly label: string;
  readonly disabled?: boolean;
  readonly formatValue?: (value: number) => string;
}
const thumbView = Submodel.defineView<Scalar.Model, Scalar.Message, ThumbProps>((model, props, h) =>
  h.submodel({
    slotId: 'behavior',
    model: model.slider,
    view: Primitive.view,
    toParentMessage: (message) => Scalar.Message.PrimitiveMessage({ message }),
    viewInputs: {
      value: model.steps.length ? nearestIndex(props.value, model.steps) : props.value,
      ariaLabel: props.label,
      isDisabled: props.disabled,
      thumbAlignment: 'Edge',
      thumbSize: '20px',
      formatValue: model.steps.length
        ? (index) => props.formatValue?.(model.steps[index]!) ?? String(model.steps[index])
        : props.formatValue,
      toView: ({ track, thumb }) =>
        h.div(
          [...track, h.DataAttribute('slot', 'range-semantic-track'), h.Class(style.semanticTrack)],
          [
            h.span(
              [
                ...shiftNavigation(thumb),
                h.DataAttribute('slot', 'slider-input'),
                h.Class(style.input),
              ],
              [],
            ),
          ],
        ),
    },
  }),
);
export const view = Submodel.defineView<Model, Message, Props>((model, props, h) => {
  const limits = Scalar.range(model.low),
    position = props.valuePosition ?? 'left',
    format = props.formatValue ?? String;
  const dragging =
    model.low.slider.dragState._tag === 'Dragging' ||
    model.high.slider.dragState._tag === 'Dragging';
  const display = () =>
    h.span(
      [h.DataAttribute('slot', 'range-values'), h.Class(style.value)],
      [
        // Ghosts for both ends, each "a – a" with the visible separator's
        // markup, so the cell takes the wider one (a negative min is wider).
        ...[limits.min, limits.max].map((end) =>
          h.span(
            [
              h.DataAttribute('slot', 'range-values-sizer'),
              h.Class(style.valueSizer),
              h.AriaHidden(true),
            ],
            [
              props.label ? h.span([], [`${props.label}: `]) : null,
              format(end),
              h.span(
                [h.DataAttribute('slot', 'range-separator'), h.Class(style.rangeSeparator)],
                ['–'],
              ),
              format(end),
            ],
          ),
        ),
        h.span(
          [h.DataAttribute('slot', 'range-values-content'), h.Class(style.rangeValuesContent)],
          [
            props.label
              ? h.span(
                  [h.DataAttribute('slot', 'slider-value-label'), h.Class(style.valueLabel)],
                  [h.span([], [props.label]), ': '],
                )
              : null,
            h.submodel({
              slotId: 'low-value',
              model: model.low,
              view: valueView,
              toParentMessage: (message) => Message.Low({ message }),
              viewInputs: {
                value: props.value[0],
                formatValue: props.formatValue,
                ariaLabel: 'Edit slider value (start)',
              },
            }),
            h.span(
              [h.DataAttribute('slot', 'range-separator'), h.Class(style.rangeSeparator)],
              ['–'],
            ),
            h.submodel({
              slotId: 'high-value',
              model: model.high,
              view: valueView,
              toParentMessage: (message) => Message.High({ message }),
              viewInputs: {
                value: props.value[1],
                formatValue: props.formatValue,
                ariaLabel: 'Edit slider value (end)',
              },
            }),
          ],
        ),
      ],
    );
  const pointer = (
    _kind: string,
    button: number,
    _sx: number,
    _sy: number,
    _t: number,
    x: number,
    _y: number,
    _id: number,
    target: EventTarget | null,
  ) => {
    if (button !== 0 || props.disabled || !(target instanceof Element)) return Option.none();
    const track = target.closest<HTMLElement>('[data-slot=slider-track]');
    if (!track) return Option.none();
    const bounds = track.getBoundingClientRect(),
      width = track.clientWidth,
      scale = bounds.width / track.offsetWidth || 1;
    const local = Math.max(0, Math.min(width - 20, (x - bounds.left) / scale - 10));
    const handles = [...track.querySelectorAll<HTMLElement>('[data-slot=slider-handle]')];
    const positions = handles.map(
      (handle) => new DOMMatrixReadOnly(getComputedStyle(handle).transform).m41,
    );
    const index =
      Math.abs(local - (positions[0] ?? 0)) <= Math.abs(local - (positions[1] ?? 0)) ? 0 : 1;
    return Option.some(
      Message.PressedPointer({ index, fraction: local / Math.max(1, width - 20), width }),
    );
  };
  return h.div(
    [
      h.DataAttribute('range', 'true'),
      h.DataAttribute('slot', 'slider'),
      h.Class(style.root(true, position)),
      h.DataAttribute('engine', 'compact'),
      h.DataAttribute('radius', props.radius ?? 'rounded'),
      h.DataAttribute('value-position', position),
      h.DataAttribute('value', String(props.value[0])),
      h.DataAttribute('high-value', String(props.value[1])),
      h.DataAttribute('min', String(limits.min)),
      h.DataAttribute('max', String(limits.max)),
      h.DataAttribute('step', String(limits.step)),
      h.DataAttribute('steps', model.low.steps.join(',')),
      h.DataAttribute('hovering', String(model.low.hover !== null)),
      h.DataAttribute(
        'hover-tooltip',
        String(
          model.low.hoverTooltip && model.low.hover !== null && !dragging && position !== 'tooltip',
        ),
      ),
      ...(dragging ? [h.DataAttribute('dragging', '')] : []),
      ...(props.disabled ? [h.DataAttribute('disabled', '')] : []),
      h.OnMount(Mount.mapMessage(Mounted(), (message) => Message.Low({ message }))),
    ],
    [
      h.div(
        [
          h.DataAttribute('slot', 'slider-hover-tooltip'),
          h.Class(style.hoverTooltip),
          h.AriaHidden(true),
        ],
        [
          h.span(
            [
              h.DataAttribute('slot', 'slider-tooltip-bubble'),
              h.DataAttribute('hover-value', String(model.low.lastHover)),
              h.Class(style.tooltipBubble),
            ],
            [format(model.low.lastHover)],
          ),
        ],
      ),
      h.span([h.DataAttribute('slot', 'slider-step-tooltip'), h.Class(style.stepTooltipHost)], []),
      props.showValue !== false && (position === 'left' || position === 'top') ? display() : null,
      h.div(
        [h.DataAttribute('slot', 'slider-track'), h.Class(style.track), h.OnPointerDown(pointer)],
        [
          h.submodel({
            slotId: 'low',
            model: model.low,
            view: thumbView,
            toParentMessage: (message) => Message.Low({ message }),
            viewInputs: {
              value: props.value[0],
              label: props.label ? `${props.label} minimum` : 'Minimum',
              disabled: props.disabled,
              formatValue: props.formatValue,
            },
          }),
          h.submodel({
            slotId: 'high',
            model: model.high,
            view: thumbView,
            toParentMessage: (message) => Message.High({ message }),
            viewInputs: {
              value: props.value[1],
              label: props.label ? `${props.label} maximum` : 'Maximum',
              disabled: props.disabled,
              formatValue: props.formatValue,
            },
          }),
          h.div(
            [h.DataAttribute('slot', 'slider-pill'), h.Class(style.pill), h.AriaHidden(true)],
            [
              h.div([h.DataAttribute('slot', 'slider-fill'), h.Class(style.fill)], []),
              h.div([h.DataAttribute('slot', 'slider-hover-bar'), h.Class(style.hoverBar)], []),
            ],
          ),
          props.showSteps
            ? h.div(
                [
                  h.DataAttribute('slot', 'slider-step-dots'),
                  h.Class(style.stepDots),
                  h.AriaHidden(true),
                ],
                (model.low.steps.length
                  ? model.low.steps
                  : Array.from(
                      { length: Math.round((limits.max - limits.min) / limits.step) + 1 },
                      (_, i) => limits.min + i * limits.step,
                    )
                ).map((value) =>
                  h.span(
                    [
                      h.Style({
                        '--dot-fraction': String(
                          Primitive.fractionOfValue(value, limits.min, limits.max),
                        ),
                      }),
                    ],
                    [],
                  ),
                ),
              )
            : null,
          ...props.value.map((value, index) =>
            h.div(
              [
                h.DataAttribute('slot', 'slider-handle'),
                h.Class(style.handle),
                h.DataAttribute('thumb', String(index)),
                h.AriaHidden(true),
              ],
              [
                h.span([h.DataAttribute('slot', 'slider-knob'), h.Class(style.knob)], []),
                position === 'tooltip' && props.showValue !== false
                  ? h.span(
                      [
                        h.DataAttribute('slot', 'slider-thumb-tooltip'),
                        h.Class(style.thumbTooltip),
                      ],
                      [
                        h.span(
                          [
                            h.DataAttribute('slot', 'slider-tooltip-bubble'),
                            h.Class(style.tooltipBubble),
                          ],
                          [format(value)],
                        ),
                      ],
                    )
                  : null,
              ],
            ),
          ),
        ],
      ),
      props.showValue !== false && (position === 'right' || position === 'bottom')
        ? display()
        : null,
    ],
  );
});
