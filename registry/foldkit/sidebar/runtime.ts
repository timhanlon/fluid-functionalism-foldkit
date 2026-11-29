import { defineSilentMount } from '../silent-mount';
import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'foldkit';
import { Message } from './state';
import {
  mountCalloutStack,
  mountCollapse,
  mountProvider,
  mountRail,
  mountShell,
  mountSheet,
  type SidebarEvent,
} from '../../shared/sidebar/behaviour';

/** A Mount stream over the neutral behaviour: its events are Foldkit's
 * Sidebar messages, shape for shape. */
const streamed =
  <M>(setup: (element: HTMLElement, emit: (event: SidebarEvent) => void) => () => void) =>
  ({ element }: { readonly element: Element }) =>
    Stream.callback<M>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? setup(element, (event) => Queue.offerUnsafe(queue, event as M))
            : () => {},
        ),
        (cleanup) => Effect.sync(cleanup),
      ),
    );
const silent = (setup: (element: HTMLElement) => () => void) => ({
  execute: ({ element }: { readonly element: Element }) =>
    Effect.acquireRelease(
      Effect.sync(() => (element instanceof HTMLElement ? setup(element) : () => {})),
      (cleanup) => Effect.sync(cleanup),
    ).pipe(Effect.andThen(Effect.never)),
});
type Of<T extends Message['_tag']> = Extract<Message, { readonly _tag: T }>;

export const ProviderMounted = Mount.defineStream('Sidebar.Provider', {
  messages: [Message.MobileDetected, Message.Toggled],
  execute: streamed<Of<'MobileDetected' | 'Toggled'>>(mountProvider),
});
export const ShellMounted = Mount.defineStream('Sidebar.Shell', {
  messages: [Message.PeekChanged],
  execute: streamed<Of<'PeekChanged'>>(mountShell),
});
export const RailMounted = Mount.defineStream('Sidebar.Rail', {
  messages: [Message.Resized, Message.ResizeChanged, Message.OpenSet, Message.Toggled],
  execute: streamed<Of<'Resized' | 'ResizeChanged' | 'OpenSet' | 'Toggled'>>(mountRail),
});
export const CollapseMounted = defineSilentMount('Sidebar.Collapse', silent(mountCollapse));
export const SheetMounted = Mount.defineStream('Sidebar.Sheet', {
  messages: [Message.MobileOpenSet],
  execute: streamed<Of<'MobileOpenSet'>>(mountSheet),
});
export const CalloutStackMounted = defineSilentMount(
  'Sidebar.CalloutStack',
  silent(mountCalloutStack),
);
