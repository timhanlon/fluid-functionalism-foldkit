import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'foldkit';
import { Message } from './state';
import {
  installFormatMenuControl,
  mountColorPicker,
  type ColorPickerEvent,
} from '../../shared/color-picker/behaviour';

type RuntimeMessage = Extract<
  Message,
  {
    readonly _tag: 'SquareMoved' | 'ChannelCommitted' | 'EyedropperDetected' | 'FormatOpenChanged';
  }
>;
const toMessage = (event: ColorPickerEvent): RuntimeMessage => {
  switch (event._tag) {
    case 'SquareMoved':
      return Message.SquareMoved({ s: event.s, v: event.v });
    case 'ChannelCommitted':
      return Message.ChannelCommitted({ channel: event.channel, value: event.value });
    case 'EyedropperDetected':
      return Message.EyedropperDetected();
    case 'FormatOpenChanged':
      return Message.FormatOpenChanged({ open: event.open });
  }
};
type FormatMenuMessage = typeof Message.FormatOpenChanged.Type;
export const FormatMenuControl = Mount.defineStream('ColorPicker.FormatMenuControl', {
  messages: [Message.FormatOpenChanged],
  execute: ({ element }) =>
    Stream.callback<FormatMenuMessage>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          installFormatMenuControl(element, (event) => {
            if (event._tag === 'FormatOpenChanged')
              Queue.offerUnsafe(queue, Message.FormatOpenChanged({ open: event.open }));
          }),
        ),
        (dispose) => Effect.sync(dispose),
      ),
    ),
});

/** Pointer and field behaviour on the panel; see `mountColorPicker`. */
export const Mounted = Mount.defineStream('ColorPicker.Interaction', {
  messages: [
    Message.SquareMoved,
    Message.ChannelCommitted,
    Message.EyedropperDetected,
    Message.FormatOpenChanged,
  ],
  execute: ({ element }) =>
    Stream.callback<RuntimeMessage>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountColorPicker(element, (event) => Queue.offerUnsafe(queue, toMessage(event)))
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
});
