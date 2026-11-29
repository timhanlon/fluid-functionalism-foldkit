// Effect UI wiring for the sortable drag-and-drop machine: the document
// listeners a drag runs while it is under way, the Commands a step asks for,
// and the attributes draggables, droppables and sortable items carry. A
// component keeps a DragModel in its Model, sends each DragEvent through
// stepDrag, and runs what the step returns with `runDragStep`.
import { Command, Component, Subscription } from '@effect/ui';
import { Effect, Schema, Stream } from 'effect';
import {
  autoScroll,
  focusDraggable,
  mountDragShield,
  resolveDropTarget,
  resolveKeyboardMove,
} from '../../shared/drag-and-drop/dom';
import {
  Direction,
  dragActive,
  keyboardActive,
  keyboardDragEvent,
  pointerActive,
  type DragEvent,
  type DragModel,
  type DragStep,
} from '../../shared/drag-and-drop/machine';

export * from '../../shared/drag-and-drop/machine';

/** Focuses a draggable by item id after a keyboard move, drop or cancel. */
export const FocusDraggable = Command.make(
  'FocusDraggable',
  { args: { itemId: Schema.String } },
  ({ itemId }) =>
    Effect.sync(() => {
      if (typeof document !== 'undefined') focusDraggable(itemId);
      return Component.noop;
    }),
);

/** Resolves the next keyboard drag position from the DOM. */
export const ResolveKeyboardMove = Command.make(
  'ResolveKeyboardMove',
  {
    args: {
      itemId: Schema.String,
      containerId: Schema.String,
      index: Schema.Number,
      direction: Direction,
    },
  },
  (args) =>
    Effect.sync(() =>
      typeof document === 'undefined'
        ? { targetContainerId: args.containerId, targetIndex: args.index }
        : resolveKeyboardMove(args),
    ),
);

/** The Commands a step asks for, its resolved keyboard move mapped through
 * `toMessage`. */
export function dragCommands<Msg>(step: DragStep, toMessage: (event: DragEvent) => Msg) {
  return [
    ...(step.focus ? [FocusDraggable.make({ itemId: step.focus })] : []),
    ...(step.resolve
      ? [
          ResolveKeyboardMove.make(step.resolve).pipe(
            Command.map((resolved) => toMessage({ _tag: 'ResolvedKeyboardMove', ...resolved })),
          ),
        ]
      : []),
  ];
}

const documentEvents = <K extends keyof DocumentEventMap>(type: K, capture = false) =>
  Stream.fromEventListener<DocumentEventMap[K]>(document, type, { capture });

/** The document listeners of one drag, keyed by `key`: pointer moves and the
 * release while a pointer drag is pending or under way (with the grabbing
 * cursor held), Escape while any drag runs, the keys of a keyboard drag, and
 * auto-scroll near the window's edge while a pointer drag moves. */
export function dragSubscriptions<Msg>(
  key: string,
  model: DragModel,
  toMessage: (event: DragEvent) => Msg,
) {
  const dragging = model.dragState._tag === 'Dragging';
  return [
    Subscription.make(
      `${key}-pointer`,
      [pointerActive(model), model.orientation],
      ([active, orientation]) =>
        active
          ? Stream.merge(
              documentEvents('pointermove').pipe(
                Stream.map((event) =>
                  toMessage({
                    _tag: 'MovedPointer',
                    // Viewport coordinates, as the draggable's press reports
                    // them: the activation threshold compares the two.
                    screenX: event.clientX,
                    screenY: event.clientY,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    dropTarget: resolveDropTarget(event.clientX, event.clientY, orientation),
                  }),
                ),
              ),
              documentEvents('pointerup').pipe(
                Stream.map(() => toMessage({ _tag: 'ReleasedPointer' })),
              ),
            )
          : Stream.empty,
    ),
    Subscription.make(`${key}-shield`, dragging && pointerActive(model), (active) =>
      active
        ? Stream.callback<Msg>(() =>
            Effect.acquireRelease(Effect.sync(mountDragShield), (release) =>
              Effect.sync(release),
            ).pipe(Effect.andThen(Effect.never)),
          )
        : Stream.empty,
    ),
    Subscription.make(`${key}-escape`, dragActive(model), (active) =>
      active
        ? documentEvents('keydown').pipe(
            Stream.filter((event) => event.key === 'Escape'),
            Stream.map(() => toMessage({ _tag: 'CancelledDrag' })),
          )
        : Stream.empty,
    ),
    Subscription.make(`${key}-keyboard`, keyboardActive(model), (active) =>
      active
        ? documentEvents('keydown').pipe(
            Stream.map((event) => {
              const drag = keyboardDragEvent(event);
              if (drag) event.preventDefault();
              return drag;
            }),
            Stream.filter((drag): drag is DragEvent => drag !== undefined),
            Stream.map(toMessage),
          )
        : Stream.empty,
    ),
    Subscription.make(`${key}-scroll`, dragging, (active) =>
      active
        ? Stream.callback<never>(() =>
            Effect.acquireRelease(
              Effect.sync(() => {
                let clientY = -1;
                const track = (event: PointerEvent) => (clientY = event.clientY);
                document.addEventListener('pointermove', track);
                const frame = { id: 0 };
                const step = () => {
                  if (clientY >= 0) autoScroll(clientY);
                  frame.id = requestAnimationFrame(step);
                };
                frame.id = requestAnimationFrame(step);
                return () => {
                  cancelAnimationFrame(frame.id);
                  document.removeEventListener('pointermove', track);
                };
              }),
              (stop) => Effect.sync(stop),
            ).pipe(Effect.andThen(Effect.never)),
          )
        : Stream.empty,
    ),
  ];
}

/** A draggable's attributes: its ids, ARIA, and the press that starts a
 * drag. Spread with `.attrs`, and add the handlers from `draggableEvents`. */
export const draggableAttributes = (itemId: string) => ({
  'data-draggable-id': itemId,
  'data-sortable-id': itemId,
  role: 'option',
  'aria-roledescription': 'draggable',
  tabindex: '0',
});
export const draggableStyle = {
  'touch-action': 'none',
  'user-select': 'none',
  '-webkit-user-select': 'none',
};
/** The event a draggable's pointerdown or keydown sends, if any. */
export const draggablePress = (
  item: { readonly itemId: string; readonly containerId: string; readonly index: number },
  press: { readonly button: number; readonly screenX: number; readonly screenY: number },
): DragEvent | undefined =>
  press.button === 0
    ? { _tag: 'PressedDraggable', ...item, screenX: press.screenX, screenY: press.screenY }
    : undefined;
export const draggableKey = (
  model: DragModel,
  item: { readonly itemId: string; readonly containerId: string; readonly index: number },
  key: string,
): DragEvent | undefined =>
  (key === ' ' || key === 'Enter') && model.dragState._tag === 'Idle'
    ? { _tag: 'ActivatedKeyboardDrag', ...item }
    : undefined;
export const droppableAttributes = (containerId: string, label?: string) => ({
  'data-droppable-id': containerId,
  role: 'listbox',
  ...(label ? { 'aria-label': label } : {}),
});
export const sortableAttributes = (itemId: string) => ({ 'data-sortable-id': itemId });
