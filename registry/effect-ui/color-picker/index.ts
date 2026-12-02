import * as cpStyle from '../../shared/color-picker/classes';
import * as dStyle from '../../shared/dropdown/classes';
import { Command, Mount, UiSchema, type View } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Dropdown } from '../dropdown';
import { Icon } from '../icons';
import { Slider } from '../slider';
import { Tooltip } from '../tooltip';
import { TooltipGroup } from '../tooltip/group';
import { mountColorPicker, type ColorPickerEvent } from '../../shared/color-picker/behaviour';
import { channelSpecs, channels, type Channel } from '../../shared/color-picker/channels';
import {
  formatLabels,
  formats,
  parseColor,
  resolveCssColor,
  rgbToHexStr,
  rgbToHsl,
  rgbToOklch,
  type ColorFormat,
} from '../../shared/color-picker/color';
import {
  commitChannel,
  commitColor,
  defaultColor,
  emitColor,
  hsvOf,
  parsedOf,
  solidRgb,
  switchColorFormat,
  syncColor,
  type ColorState,
  type Emitted,
} from '../../shared/color-picker/logic';

export { defaultColor };

export const Format = Schema.Literals(formats);
export const Parsed = Schema.Struct({
  h: Schema.Number,
  s: Schema.Number,
  v: Schema.Number,
  a: Schema.Number,
  r: Schema.Number,
  g: Schema.Number,
  b: Schema.Number,
  hex: Schema.String,
  rgb: Schema.String,
  hsl: Schema.String,
  oklch: Schema.String,
});
/** A swatch for the strip: a CSS color, or one with a name (tooltip and
 * accessible label). */
export const SwatchItem = Schema.Union([
  Schema.String,
  Schema.Struct({ color: Schema.String, label: Schema.optional(Schema.String) }),
]);
export type SwatchItem = typeof SwatchItem.Type;

export const ColorPickerProps = Schema.Struct({
  id: Schema.String,
  /** Controlled: the color, in any CSS form. Leave it out and the panel keeps
   * its own, starting from `defaultValue`. */
  value: Schema.optional(Schema.String),
  defaultValue: Schema.optional(Schema.String),
  /** Controlled: the format the fields and the reported value use. */
  format: Schema.optional(Format),
  defaultFormat: Schema.optional(Format),
  /** Any CSS colors, named ones included. */
  swatches: Schema.optional(Schema.Array(SwatchItem)),
  /** The button already hides itself where window.EyeDropper is missing. */
  hideEyedropper: Schema.optional(Schema.Boolean),
  size: Schema.optional(Schema.Literals(['default', 'compact'])),
  radius: Schema.optional(Schema.Literals(['rounded', 'pill', 'sharp'])),
  icons: Schema.optional(Schema.String),
  /** Surface classes for the panel; a popover lifts it two levels. */
  surface: Schema.optional(Schema.String),
  className: Schema.optional(Schema.String),
  /** false: the format menu renders inside the panel (in a popover). */
  portalMenu: Schema.optional(Schema.Boolean),
  /** Holds the format menu open: a frozen-open illustration. */
  formatOpen: Schema.optional(Schema.Boolean),
});
export type ColorPickerProps = typeof ColorPickerProps.Type;

export const ColorPickerModel = Schema.Struct({
  h: Schema.Number,
  s: Schema.Number,
  v: Schema.Number,
  a: Schema.Number,
  oklchHue: Schema.NullOr(Schema.Number),
  format: Format,
  lastEmitted: Schema.String,
  /** window.EyeDropper exists (Chromium); detected after mount. */
  eyedropper: Schema.Boolean,
  formatOpen: Schema.Boolean,
  /** The channel field under the pointer, and the one whose tooltip shows. */
  pointing: Schema.NullOr(Schema.String),
  tip: Schema.NullOr(Schema.String),
  /** A channel tooltip showed a moment ago: the next opens at once, as in a
   * tooltip group. */
  warm: Schema.Boolean,
  warmGeneration: Schema.Number,
});
export type ColorPickerModel = typeof ColorPickerModel.Type;

const ColorPickerMessage = UiSchema.TaggedEnum({
  ReportedPanel: { event: Schema.declare((_: unknown): _ is ColorPickerEvent => true) },
  PressedSquareKey: { key: Schema.String, shift: Schema.Boolean },
  ChangedHue: { value: Schema.Number },
  ChangedAlpha: { value: Schema.Number },
  PickedFormat: { value: Schema.String },
  OpenedFormatMenu: {},
  ClosedFormatMenu: {},
  ClickedEyedropper: {},
  PickedEyedropperColor: {
    hex: Schema.String,
    requestedHue: Schema.Number,
    requestedFormat: Format,
  },
  CancelledEyedropper: {},
  ClickedSwatch: { color: Schema.String },
  EnteredField: { key: Schema.String },
  LeftField: {},
  CompletedWaitBeforeTip: { key: Schema.String },
  CompletedWaitBeforeCooling: { generation: Schema.Number },
});
type ColorPickerMessage = typeof ColorPickerMessage.Type;
export const ColorPickerEvents = UiSchema.TaggedEnum({
  /** The color in the current format, plus every format. */
  ValueChanged: { value: Schema.String, parsed: Parsed },
  /** A format change, with the same color in the new format. */
  FormatChanged: { format: Format, value: Schema.String, parsed: Parsed },
});

/** The square's drag and ghost ring, the channel fields' draft, commit and
 * scrub, the swatches' hover, and EyeDropper detection. */
export const RunColorPicker = Mount.makeStream(
  'RunColorPicker',
  { args: {} },
  (root: HTMLElement) =>
    Stream.callback<ColorPickerEvent>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => mountColorPicker(root, (event) => Queue.offerUnsafe(queue, event))),
        (dispose) => Effect.sync(dispose),
      ),
    ),
);
/** The browser's EyeDropper: a picked color, or nothing on Escape. */
export const PickFromScreen = Command.make(
  'PickFromScreen',
  { args: { hue: Schema.Number, format: Format } },
  ({ hue, format }) =>
    Effect.tryPromise(async () => {
      const Ctor = (
        window as unknown as { EyeDropper: new () => { open(): Promise<{ sRGBHex: string }> } }
      ).EyeDropper;
      return ColorPickerMessage.PickedEyedropperColor({
        hex: (await new Ctor().open()).sRGBHex,
        requestedHue: hue,
        requestedFormat: format,
      });
    }).pipe(Effect.catch(() => Effect.succeed(ColorPickerMessage.CancelledEyedropper()))),
);
/** A channel tooltip waits before it shows, as Fluid's tooltips do. */
const WaitBeforeTip = Command.make(
  'WaitBeforeTip',
  { args: { key: Schema.String }, mode: 'switch' },
  ({ key }) =>
    Effect.sleep('300 millis').pipe(Effect.as(ColorPickerMessage.CompletedWaitBeforeTip({ key }))),
);
/** After a tooltip closes, the next one opens at once for a moment. */
const WaitBeforeCooling = Command.make(
  'WaitBeforeCooling',
  { args: { generation: Schema.Number }, mode: 'switch' },
  ({ generation }) =>
    Effect.sleep('300 millis').pipe(
      Effect.as(ColorPickerMessage.CompletedWaitBeforeCooling({ generation })),
    ),
);

const hueTrack =
  'linear-gradient(to right, hsl(0,100%,50%), hsl(60,100%,50%), hsl(120,100%,50%), hsl(180,100%,50%), hsl(240,100%,50%), hsl(300,100%,50%), hsl(360,100%,50%))';
const checker =
  'conic-gradient(var(--checker-a) 0 25%, var(--checker-b) 0 50%, var(--checker-a) 0 75%, var(--checker-b) 0)';
const normalize = (color: string) => {
  const parsed = parseColor(color) ?? resolveCssColor(color);
  return parsed
    ? rgbToHexStr(parsed.r, parsed.g, parsed.b, parsed.a).toLowerCase()
    : color.toLowerCase();
};
/** The color the panel shows: its own, or a controlled value and format. */
const viewed = (model: ColorPickerModel, props: ColorPickerProps): ColorPickerModel => {
  const synced = props.value === undefined ? model : syncColor(model, props.value);
  return props.format === undefined || synced.format === props.format
    ? synced
    : { ...synced, format: props.format };
};
/** Channel tooltips glide in three places across RGB, HSL and OKLCH. */
const tipSlot = (channel: string) =>
  channel === 'alphaPercent'
    ? 'alpha'
    : ['r', 'hSL', 'L'].includes(channel)
      ? 'first'
      : ['g', 'sSL', 'C'].includes(channel)
        ? 'second'
        : 'third';

/** Upstream's ColorPicker panel: the HSV square at the current hue, hue and
 * alpha rails, the format menu and eyedropper, the channel fields for the
 * format, and an optional swatch strip. One color held as HSV and alpha;
 * every edit reports `ValueChanged` in the selected format. */
export const ColorPicker = Html.component({
  name: 'FluidColorPicker',
  props: ColorPickerProps,
  model: ColorPickerModel,
  message: ColorPickerMessage,
  events: ColorPickerEvents,
  restore: false,
}).make({
  init: ({ props }) => ({
    ...hsvOf(props.value ?? props.defaultValue ?? defaultColor),
    oklchHue: null,
    format: props.format ?? props.defaultFormat ?? 'hex',
    lastEmitted: '',
    eyedropper: false,
    formatOpen: false,
    pointing: null,
    tip: null,
    warm: false,
    warmGeneration: 0,
  }),
  update: ($, message) => {
    const props = $.props;
    // A controlled value or format is applied before the message, and a
    // controlled format stays the parent's after it.
    const base = viewed($.model, props);
    const keep = (state: ColorPickerModel): ColorPickerModel =>
      props.format === undefined ? state : { ...state, format: $.model.format };
    const report = (result: Emitted<ColorPickerModel> | undefined) =>
      result
        ? $.set(keep(result.state)).emit(
            ColorPickerEvents.ValueChanged({ value: result.value, parsed: result.parsed }),
          )
        : $.model;
    const leave = () => {
      if ($.model.tip === null) return $.evolve({ pointing: null });
      const generation = $.model.warmGeneration + 1;
      return $.evolve({ pointing: null, tip: null, warm: true, warmGeneration: generation }).run(
        WaitBeforeCooling.make({ generation }),
      );
    };
    return ColorPickerMessage.match(message, {
      ReportedPanel: ({ event }) => {
        switch (event._tag) {
          case 'SquareMoved':
            return report(
              emitColor(base, {
                s: Math.max(0, Math.min(1, event.s)),
                v: Math.max(0, Math.min(1, event.v)),
              }),
            );
          case 'ChannelCommitted':
            return report(commitChannel(base, event.channel, event.value));
          case 'EyedropperDetected':
            return $.model.eyedropper ? $.model : $.evolve({ eyedropper: true });
          // The format menu's open isn't controlled here.
          case 'FormatOpenChanged':
            return $.model;
        }
      },
      PressedSquareKey: ({ key, shift }) => {
        const step = shift ? 0.1 : 0.01;
        const [ds, dv] =
          key === 'ArrowLeft'
            ? [-step, 0]
            : key === 'ArrowRight'
              ? [step, 0]
              : key === 'ArrowUp'
                ? [0, step]
                : [0, -step];
        return report(
          emitColor(base, {
            s: Math.max(0, Math.min(1, base.s + ds)),
            v: Math.max(0, Math.min(1, base.v + dv)),
          }),
        );
      },
      // A hue picked on the rail is a new stated hue: the sticky OKLCH hue goes.
      ChangedHue: ({ value }) => report(emitColor({ ...base, oklchHue: null }, { h: value })),
      ChangedAlpha: ({ value }) => report(emitColor(base, { a: value / 100 })),
      PickedFormat: ({ value }) => {
        if (!formats.includes(value as ColorFormat)) return $.model;
        const result = switchColorFormat(base, value as ColorFormat);
        return $.set(keep(result.state)).emit(
          ColorPickerEvents.FormatChanged({
            format: value as ColorFormat,
            value: result.value,
            parsed: result.parsed,
          }),
        );
      },
      OpenedFormatMenu: () => $.evolve({ formatOpen: true }),
      ClosedFormatMenu: () => $.evolve({ formatOpen: false }),
      ClickedEyedropper: () =>
        $.set($.model).run(PickFromScreen.make({ hue: base.h, format: base.format })),
      PickedEyedropperColor: ({ hex, requestedHue, requestedFormat }) => {
        const result = commitColor({ ...base, h: requestedHue, format: requestedFormat }, hex);
        return result
          ? report({ ...result, state: { ...result.state, format: base.format } })
          : $.model;
      },
      CancelledEyedropper: () => $.model,
      ClickedSwatch: ({ color }) => report(commitColor(base, color)),
      EnteredField: ({ key }) => {
        if ($.model.pointing === key) return $.model;
        // A grouped tooltip opens at once while another is showing or just closed.
        const grouped = base.format !== 'hex';
        return grouped && ($.model.tip !== null || $.model.warm)
          ? $.evolve({ pointing: key, tip: key, warm: false })
          : $.evolve({ pointing: key, tip: null }).run(WaitBeforeTip.make({ key }));
      },
      LeftField: leave,
      CompletedWaitBeforeTip: ({ key }) =>
        $.model.pointing === key ? $.evolve({ tip: key }) : $.model,
      CompletedWaitBeforeCooling: ({ generation }) =>
        generation === $.model.warmGeneration ? $.evolve({ warm: false }) : $.model,
    });
  },
  view: (h, stored) => {
    const props = h.props;
    type Msg = ColorPickerMessage;
    const M = ColorPickerMessage;
    const model = viewed(stored, props);
    const size = props.size ?? 'default';
    const parsed = parsedOf(model);
    const solid = solidRgb(model);
    const solidColor = `rgb(${solid.r}, ${solid.g}, ${solid.b})`;

    const square = h.div
      .key('square')
      .attr('data-slot', 'color-picker-square')
      .class(cpStyle.square)
      .attrs({ role: 'application', 'aria-label': 'Saturation and brightness', tabindex: '0' })
      .on(
        'keydown',
        ({ key, shift }) =>
          key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown'
            ? M.PressedSquareKey({ key, shift })
            : undefined,
        { preventDefault: true },
      )
      .children(
        // Black rising over white to the pure hue: the HSV plane for this hue.
        h.div
          .attr('data-slot', 'color-picker-plane')
          .class(cpStyle.plane)
          .style({
            background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${model.h}, 100%, 50%))`,
          }),
        h.div
          .attr('data-slot', 'color-picker-thumb')
          .class(cpStyle.thumb)
          .style({
            left: `${model.s * 100}%`,
            top: `${(1 - model.v) * 100}%`,
            backgroundColor: `rgb(${parsed.r}, ${parsed.g}, ${parsed.b})`,
          }),
        // The stand-in cursor while hovering, placed by the runtime.
        h.div
          .attr('data-slot', 'color-picker-ghost')
          .class(cpStyle.ghost)
          .attr('aria-hidden', 'true'),
      );

    const rails = h.div
      .key('rails')
      .attr('data-slot', 'color-picker-rails')
      .class(cpStyle.rails)
      .children(
        Slider(h, {
          key: 'hue',
          props: {
            id: `${props.id}-hue`,
            value: model.h,
            label: 'Hue',
            min: 0,
            max: 360,
            showValue: false,
            hideFill: true,
            thumbColor: `hsl(${model.h}, 100%, 50%)`,
            thumbBorderColor: 'rgba(255,255,255,0.9)',
            trackStyle: { background: hueTrack, borderColor: 'transparent' },
            radius: props.radius,
          },
          onEmit: { RequestedValue: ({ value }) => M.ChangedHue({ value }) },
        }),
        Slider(h, {
          key: 'alpha',
          props: {
            id: `${props.id}-alpha`,
            value: Math.round(model.a * 100),
            label: 'Alpha',
            min: 0,
            max: 100,
            showValue: false,
            hideFill: true,
            thumbColor: solidColor,
            thumbBorderColor: 'rgba(255,255,255,0.9)',
            trackStyle: {
              backgroundImage: `linear-gradient(to right, rgba(${solid.r}, ${solid.g}, ${solid.b}, 0) 0%, ${solidColor} 98%), ${checker}`,
              backgroundSize: '100% 100%, 8px 8px',
              borderWidth: '0',
            },
            radius: props.radius,
          },
          onEmit: { RequestedValue: ({ value }) => M.ChangedAlpha({ value }) },
        }),
      );

    const formatMenu = Dropdown(h, {
      key: 'format',
      props: {
        label: formatLabels[model.format],
        items: formats.map((format) => ({ value: format, label: formatLabels[format] })),
        selection: { mode: 'single', value: model.format },
        checkmarks: false,
        size,
        radius: props.radius,
        surfaceLevel: 5,
        portal: props.portalMenu ?? true,
        pinned: props.formatOpen,
      },
      popupClassName: cpStyle.formatMenu,
      popupAttributes: { 'data-cp-format': '' },
      onPick: (value) => M.PickedFormat({ value }),
      onOpened: () => M.OpenedFormatMenu(),
      onClosed: () => M.ClosedFormatMenu(),
      trigger: (element) =>
        element
          .attr('data-slot', 'color-picker-format')
          .class(cpStyle.format)
          .attr('data-cp-format-open', String(props.formatOpen ?? model.formatOpen))
          .children(
            h.span
              .attr('data-dropdown-trigger-content', '')
              .class(dStyle.triggerContent)
              .children(
                h.span.children(formatLabels[model.format]),
                h.span
                  .attr('data-slot', 'color-picker-chevron')
                  .class(cpStyle.chevron)
                  .attr('aria-hidden', 'true')
                  .children(Icon<Msg>('chevron-down', props.icons)),
              ),
          ),
    });

    const eyedropper =
      model.eyedropper && !props.hideEyedropper
        ? h.button
            .key('eyedropper')
            .attr('data-slot', 'color-picker-eyedropper')
            .class(cpStyle.eyedropper)
            .attrs({ type: 'button', 'aria-label': 'Pick color from screen' })
            .on('click', M.ClickedEyedropper())
            .children(
              h.span
                .attr('data-slot', 'color-picker-glyph')
                .class(cpStyle.glyph)
                .attr('aria-hidden', 'true')
                .children(Icon<Msg>('pipette', props.icons)),
            )
        : null;

    const field = (
      channel: Channel,
      label: string,
      tipLabel: string,
      value: string,
      options: { readonly prefix?: string; readonly inputMode?: string } = {},
    ) => {
      const spec = channel === 'hex' ? undefined : channelSpecs[channel];
      const tipKey = model.format === 'hex' ? channel : tipSlot(channel);
      const input = h.input
        .attr('data-slot', 'color-picker-input')
        .class(cpStyle.input)
        .attrs({
          'aria-label': label,
          inputmode: options.inputMode ?? (spec ? 'numeric' : 'text'),
          autocomplete: 'off',
          spellcheck: 'false',
          // The runtime owns the uncommitted draft: the value is an attribute,
          // so a redraw for something else never overwrites typing.
          value,
          'data-value': value,
          'data-channel': channel,
          ...(spec
            ? {
                role: 'spinbutton',
                'aria-valuemin': String(spec.min),
                'aria-valuemax': String(spec.max),
                'aria-valuenow': String(parseFloat(value.replace('%', ''))),
                'aria-valuetext': value,
                'data-min': String(spec.min),
                'data-max': String(spec.max),
                'data-step': String(spec.step),
                'data-shift-step': String(spec.shiftStep),
                'data-decimals': spec.decimals === undefined ? undefined : String(spec.decimals),
                'data-percent': spec.percent ? '' : undefined,
                'data-wrap': spec.wrap ? '' : undefined,
              }
            : {}),
        });
      const prefix = options.prefix
        ? h.span
            .attr('data-slot', 'color-picker-prefix')
            .class(cpStyle.prefix)
            .children(options.prefix)
        : null;
      const id = `${props.id}-tip-${channel}-trigger`;
      return Tooltip(h, {
        key: `tip-${tipKey}`,
        props: {
          content: tipLabel,
          radius: props.radius,
          anchor: id,
          forceOpen: model.tip === tipKey,
        },
        anchored: h.div
          .id(id)
          .attr('data-slot', 'color-picker-cell')
          .class(cpStyle.cell)
          .on('pointerenter', (event) =>
            event.pointerType !== 'touch' ? M.EnteredField({ key: tipKey }) : undefined,
          )
          .on('pointerleave', (event) =>
            event.pointerType !== 'touch' ? M.LeftField() : undefined,
          )
          .on('mousedown', M.LeftField())
          .children(
            h.div
              .attr('data-slot', 'color-picker-field')
              .class(cpStyle.field)
              .attr('data-scrub', spec ? '' : undefined)
              .children(
                spec
                  ? h.span
                      .attr('data-slot', 'color-picker-scrub')
                      .class(cpStyle.scrub)
                      .attr('role', 'presentation')
                      .children(prefix, input)
                  : [prefix, input],
              ),
          ),
      });
    };
    const alphaField = field('alphaPercent', 'Alpha', 'Alpha', `${Math.round(parsed.a * 100)}%`);
    const inputRow = <C extends View.Children<Msg>>(fields: C) =>
      h.div
        .key(`inputs-${model.format}`)
        .attr('data-slot', 'color-picker-inputs')
        .class(cpStyle.inputs)
        .attr('data-columns', model.format === 'hex' ? '2' : '4')
        .children(
          model.format === 'hex' ? fields : TooltipGroup(h, { key: 'channels', children: fields }),
        );
    const inputs = (() => {
      switch (model.format) {
        case 'hex':
          return inputRow([
            field('hex', 'Hex value', 'Hex', parsed.hex.replace(/^#/, '').toUpperCase(), {
              prefix: '#',
            }),
            alphaField,
          ]);
        case 'rgb':
          return inputRow([
            field('r', 'Red', 'Red', String(parsed.r)),
            field('g', 'Green', 'Green', String(parsed.g)),
            field('b', 'Blue', 'Blue', String(parsed.b)),
            alphaField,
          ]);
        case 'hsl': {
          const hsl = rgbToHsl(parsed.r, parsed.g, parsed.b);
          return inputRow([
            field('hSL', 'Hue', 'Hue', String(Math.round(hsl.h))),
            field('sSL', 'Saturation', 'Saturation', String(Math.round(hsl.s * 100))),
            field('lSL', 'Lightness', 'Lightness', String(Math.round(hsl.l * 100))),
            alphaField,
          ]);
        }
        case 'oklch': {
          const oklch = rgbToOklch(parsed.r, parsed.g, parsed.b);
          return inputRow([
            field('L', 'Lightness', 'Lightness', (oklch.L * 100).toFixed(0), {
              inputMode: 'decimal',
            }),
            field('C', 'Chroma', 'Chroma', oklch.C.toFixed(2), { inputMode: 'decimal' }),
            field('H', 'Hue', 'Hue', (model.oklchHue ?? oklch.H).toFixed(0)),
            alphaField,
          ]);
        }
      }
    })();

    const swatchItems = (props.swatches ?? []).map((item) =>
      typeof item === 'string' ? { color: item, label: undefined } : item,
    );
    const selectedSwatch = swatchItems.findIndex(
      (item) => normalize(item.color) === parsed.hex.toLowerCase(),
    );
    const swatchButton = (
      element: ReturnType<typeof h.button.key>,
      color: string,
      label: string | undefined,
      index: number,
    ) =>
      element
        .attr('data-slot', 'color-picker-swatch')
        .class(cpStyle.swatch)
        .attrs({
          type: 'button',
          'aria-label': label ?? `Select color ${color}`,
          'aria-pressed': `${index === selectedSwatch}`,
        })
        .on('click', M.ClickedSwatch({ color }))
        .children(
          h.span
            .attr('data-slot', 'color-picker-band')
            .class(cpStyle.band)
            .attr('aria-hidden', 'true'),
          h.span
            .attr('data-slot', 'color-picker-chip')
            .class(cpStyle.chip)
            .style({ backgroundImage: checker, backgroundSize: '8px 8px' })
            .children(
              h.span
                .attr('data-slot', 'color-picker-chip-color')
                .class(cpStyle.chipColor)
                .style({ backgroundColor: color }),
            ),
        );
    const swatchRow = h.div
      .attr('data-slot', 'color-picker-swatches')
      .class(cpStyle.swatches)
      .children(
        swatchItems.map(({ color, label }, index) =>
          label
            ? Tooltip(h, {
                key: `swatch-${index}`,
                props: { content: label, sideOffset: 2, radius: props.radius },
                trigger: (element) =>
                  swatchButton(element as never, color, label, index).key(`${color}-${index}`),
              })
            : swatchButton(h.button.key(`${color}-${index}`), color, label, index),
        ),
      );
    const swatchStrip =
      swatchItems.length === 0
        ? null
        : swatchItems.some((item) => item.label)
          ? TooltipGroup(h, { key: 'swatches', children: [swatchRow] })
          : swatchRow;

    return h.div
      .attr('data-slot', 'color-picker')
      .class(cpStyle.panel(props))
      .attrs({
        'data-size': size,
        'data-radius': props.radius ?? 'rounded',
        'data-cp-format-open': 'auto',
      })
      .style({ width: '280px' })
      .onMount(RunColorPicker({}).pipe(Mount.map((event) => M.ReportedPanel({ event }))))
      .children(
        square,
        rails,
        h.div
          .key('controls')
          .attr('data-slot', 'color-picker-inputs')
          .class(cpStyle.inputs)
          .attr('data-columns', '2')
          .children(formatMenu, eyedropper),
        inputs,
        swatchStrip,
      );
  },
});

export type { ColorState };
export { channels };
