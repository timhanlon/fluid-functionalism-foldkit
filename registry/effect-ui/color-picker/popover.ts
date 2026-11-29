import * as cpStyle from '../../shared/color-picker/classes';
import * as popupStyle from '../../shared/popup/classes';
import { Component, Mount, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Popover } from '@effect/ui-kit';
import { Effect, Schema } from 'effect';
import { mountHover } from '../../../src/fluid-hover/engine';
import { Icon } from '../icons';
import { shapeRadius } from '../../shared/shape';
import { parseColor, rgbToHexStr } from '../../shared/color-picker/color';
import { ColorPicker, ColorPickerEvents, Format, Parsed, SwatchItem } from './index';
import { defaultColor } from '../../shared/color-picker/logic';
import { Tile } from './tile';

export const ColorPickerPopoverProps = Schema.Struct({
  id: Schema.String,
  /** Controlled: the color. Leave it out and the popover keeps its own,
   * starting from `defaultValue`. */
  value: Schema.optional(Schema.String),
  defaultValue: Schema.optional(Schema.String),
  format: Schema.optional(Format),
  defaultFormat: Schema.optional(Format),
  swatches: Schema.optional(Schema.Array(SwatchItem)),
  hideEyedropper: Schema.optional(Schema.Boolean),
  size: Schema.optional(Schema.Literals(['default', 'compact'])),
  radius: Schema.optional(Schema.Literals(['rounded', 'pill', 'sharp'])),
  icons: Schema.optional(Schema.String),
  triggerLabel: Schema.optional(Schema.String),
  triggerLabelPosition: Schema.optional(Schema.Literals(['left', 'right'])),
  /** The color as 6-digit hex beside the tile (alpha left out). Default true. */
  triggerShowValue: Schema.optional(Schema.Boolean),
  /** An X inside the trigger that reports `Removed` without opening. */
  triggerShowRemove: Schema.optional(Schema.Boolean),
  triggerClassName: Schema.optional(Schema.String),
  /** The surface the trigger sits on; the panel floats two levels above. */
  surfaceLevel: Schema.optional(Schema.Number),
});
export type ColorPickerPopoverProps = typeof ColorPickerPopoverProps.Type;

const ColorPickerPopoverMessage = UiSchema.TaggedEnum({
  RequestedOpenPopover: {},
  RequestedClosePopover: {},
  ChangedPanelValue: { value: Schema.String, parsed: Parsed },
  ChangedPanelFormat: { format: Format, value: Schema.String, parsed: Parsed },
  ClickedRemove: {},
});
export const ColorPickerPopoverEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String, parsed: Parsed },
  FormatChanged: { format: Format, value: Schema.String, parsed: Parsed },
  Removed: {},
  OpenChanged: { open: Schema.Boolean },
});

/** One fluid hover across the open segment and the remove X. */
export const HoverSegments = Mount.make('HoverSegments', { args: {} }, (field: HTMLElement) =>
  Effect.acquireRelease(
    Effect.sync(() =>
      mountHover(field, {
        itemSelector:
          ':is([data-slot=color-picker-segment-open],[data-slot=color-picker-segment-remove])',
        axis: 'x',
        radius: () => `${shapeRadius(field.dataset.radius, 5, 17, 0)}px`,
      }),
    ),
    (hover) => Effect.sync(() => hover.dispose()),
  ).pipe(Effect.andThen(Effect.never), Effect.as(Component.noop)),
);

/** Upstream's ColorPickerPopover: a tile and hex trigger (or a two-segment
 * field with a remove X) opening the panel two surface levels up, its format
 * menu inside the panel. Content after the color goes in `trailing`. */
export const ColorPickerPopover = Html.component({
  name: 'FluidColorPickerPopover',
  props: ColorPickerPopoverProps,
  model: Schema.Struct({
    open: Schema.Boolean,
    /** The popover owns the value, since the trigger shows it too. */
    value: Schema.String,
    /** Each open draws a fresh panel. */
    openGeneration: Schema.Number,
  }),
  message: ColorPickerPopoverMessage,
  events: ColorPickerPopoverEvents,
  slots: ['trailing'],
  restore: false,
}).make({
  init: ({ props }) => ({
    open: false,
    value: props.value ?? props.defaultValue ?? defaultColor,
    openGeneration: 0,
  }),
  update: ($, message) =>
    ColorPickerPopoverMessage.match(message, {
      RequestedOpenPopover: () =>
        $.model.open
          ? $.model
          : $.evolve({ open: true, openGeneration: (n) => n + 1 }).emit(
              ColorPickerPopoverEvents.OpenChanged({ open: true }),
            ),
      RequestedClosePopover: () =>
        $.model.open
          ? $.evolve({ open: false }).emit(ColorPickerPopoverEvents.OpenChanged({ open: false }))
          : $.model,
      ChangedPanelValue: ({ value, parsed }) =>
        $.evolve({ value }).emit(ColorPickerPopoverEvents.ValueChanged({ value, parsed })),
      ChangedPanelFormat: ({ format, value, parsed }) =>
        $.evolve({ value }).emit(ColorPickerPopoverEvents.FormatChanged({ format, value, parsed })),
      ClickedRemove: () => $.emit(ColorPickerPopoverEvents.Removed()),
    }),
  view: (h, model) => {
    const props = h.props;
    type Msg = typeof ColorPickerPopoverMessage.Type;
    const M = ColorPickerPopoverMessage;
    const value = props.value ?? model.value;
    const compact = props.size === 'compact';
    const parsed = parseColor(value);
    const tileColor = parsed ? rgbToHexStr(parsed.r, parsed.g, parsed.b, parsed.a) : value;
    const valueLabel = parsed
      ? rgbToHexStr(parsed.r, parsed.g, parsed.b, 1).replace(/^#/, '').toUpperCase()
      : value;
    const level = Math.min((props.surfaceLevel ?? 3) + 2, 8);
    const label = (side: 'left' | 'right') =>
      props.triggerLabel && (props.triggerLabelPosition ?? 'left') === side
        ? h.span
            .key(`label-${side}`)
            .attr('data-slot', 'color-picker-trigger-label')
            .class(cpStyle.triggerLabel)
            .children(props.triggerLabel)
        : null;
    const content = [
      label('left'),
      Tile(h, { color: tileColor, size: compact ? 16 : 20, radius: props.radius }).key('tile'),
      props.triggerShowValue === false
        ? null
        : h.span
            .key('value')
            .attr('data-slot', 'color-picker-trigger-value')
            .class(cpStyle.triggerValue)
            .children(valueLabel),
      label('right'),
      h.slots.trailing,
    ];
    return Popover(h, {
      props: {
        open: model.open,
        // A fixed trigger id: the kit's generated one changes between
        // renders, and a stale one leaves the panel without its anchor.
        triggerId: `${props.id}-trigger`,
        side: 'bottom',
        align: 'start',
        sideOffset: 6,
        collisionPadding: 5,
      },
      onEmit: {
        RequestedOpen: () => M.RequestedOpenPopover(),
        RequestedClose: () => M.RequestedClosePopover(),
        Settled: () => undefined,
      },
      view: (popover) =>
        h.div
          .attr('data-slot', 'color-picker-popover-root')
          .class(cpStyle.popoverRoot)
          .attrs({
            'data-size': compact ? 'compact' : 'default',
            'data-radius': props.radius ?? 'rounded',
          })
          .children(
            props.triggerShowRemove
              ? h.div
                  .key('field')
                  .attr('data-slot', 'color-picker-trigger-field')
                  .class(cpStyle.triggerField(props.triggerClassName))
                  .attrs({
                    'data-slot': 'color-picker-trigger-field',
                    'data-radius': props.radius ?? 'rounded',
                  })
                  .onMount(HoverSegments({}))
                  .children(
                    popover
                      .trigger({
                        element: h.button
                          .id(`${props.id}-trigger`)
                          .attr('data-slot', 'color-picker-segment-open')
                          .class(cpStyle.segmentOpen)
                          .attrs({
                            'aria-haspopup': 'dialog',
                            'data-open': String(model.open),
                          }),
                      })
                      .children(content),
                    h.button
                      .attr('data-slot', 'color-picker-segment-remove')
                      .class(cpStyle.segmentRemove)
                      .attrs({ type: 'button', 'aria-label': 'Remove color' })
                      .on('click', M.ClickedRemove())
                      .children(
                        h.span
                          .attr('data-slot', 'color-picker-glyph')
                          .class(cpStyle.removeGlyph)
                          .attr('aria-hidden', 'true')
                          .children(Icon<Msg>('x', props.icons)),
                      ),
                  )
              : popover
                  .trigger({
                    element: h.button
                      .key('trigger')
                      .id(`${props.id}-trigger`)
                      .attr('data-slot', 'color-picker-trigger')
                      .class(cpStyle.trigger(props.triggerClassName))
                      .attrs({ 'aria-haspopup': 'dialog', 'data-open': String(model.open) }),
                  })
                  .children(content),
            popover.portal(h.dialog.key('portal'))?.children(
              popover
                .positioner(h.div.attr('data-popup-positioner', '').class(popupStyle.positioner))
                .children(
                  popover
                    .popup(
                      h.div
                        .attr('data-popup', '')
                        .attr('data-slot', 'color-picker-popover')
                        .class(popupStyle.panel, cpStyle.popover)
                        .attrs({
                          role: 'dialog',
                          'aria-label': props.triggerLabel || 'Color picker',
                        }),
                    )
                    .children(
                      ColorPicker(h, {
                        key: `panel-${model.openGeneration}`,
                        props: {
                          id: `${props.id}-panel`,
                          value,
                          defaultFormat: props.defaultFormat,
                          format: props.format,
                          swatches: props.swatches,
                          hideEyedropper: props.hideEyedropper,
                          size: props.size,
                          radius: props.radius,
                          icons: props.icons,
                          surface: `bg-surface-${level} shadow-surface-3`,
                          portalMenu: false,
                        },
                        onEmit: {
                          ValueChanged: ({ value, parsed }) =>
                            M.ChangedPanelValue({ value, parsed }),
                          FormatChanged: ({ format, value, parsed }) =>
                            M.ChangedPanelFormat({ format, value, parsed }),
                        },
                      }),
                    ),
                ),
            ) ?? null,
          ),
    });
  },
});

export { ColorPickerEvents };
