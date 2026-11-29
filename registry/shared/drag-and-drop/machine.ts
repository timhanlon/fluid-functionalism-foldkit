// A sortable drag-and-drop state machine, ported from @foldkit/ui's
// dragAndDrop for the Effect UI port (the kit has none). It is plain data and
// a step function: the caller runs what a step asks for (focus an item,
// resolve a keyboard move) and reports the result back as an event.
import { Option, Schema } from 'effect';

export const Orientation = Schema.Literals(['Horizontal', 'Vertical']);
export type Orientation = typeof Orientation.Type;
const ScreenPoint = Schema.Struct({ screenX: Schema.Number, screenY: Schema.Number });
const ClientPoint = Schema.Struct({ clientX: Schema.Number, clientY: Schema.Number });
export const DropTarget = Schema.Struct({ containerId: Schema.String, index: Schema.Number });
export type DropTarget = typeof DropTarget.Type;

export const DragState = Schema.TaggedUnion({
  Idle: {},
  Pending: {
    itemId: Schema.String,
    containerId: Schema.String,
    index: Schema.Number,
    origin: ScreenPoint,
  },
  Dragging: {
    itemId: Schema.String,
    sourceContainerId: Schema.String,
    sourceIndex: Schema.Number,
    origin: ScreenPoint,
    current: ClientPoint,
    dropTarget: Schema.NullOr(DropTarget),
  },
  KeyboardDragging: {
    itemId: Schema.String,
    sourceContainerId: Schema.String,
    sourceIndex: Schema.Number,
    targetContainerId: Schema.String,
    targetIndex: Schema.Number,
  },
});
export type DragState = typeof DragState.Type;

export const DragModel = Schema.Struct({
  id: Schema.String,
  orientation: Orientation,
  activationThreshold: Schema.Number,
  dragState: DragState,
});
export type DragModel = typeof DragModel.Type;

export const Direction = Schema.Literals([
  'Up',
  'Down',
  'Left',
  'Right',
  'NextContainer',
  'PreviousContainer',
]);
export type Direction = typeof Direction.Type;

export const DragEvent = Schema.TaggedUnion({
  PressedDraggable: {
    itemId: Schema.String,
    containerId: Schema.String,
    index: Schema.Number,
    screenX: Schema.Number,
    screenY: Schema.Number,
  },
  MovedPointer: {
    screenX: Schema.Number,
    screenY: Schema.Number,
    clientX: Schema.Number,
    clientY: Schema.Number,
    dropTarget: Schema.NullOr(DropTarget),
  },
  ReleasedPointer: {},
  CancelledDrag: {},
  ActivatedKeyboardDrag: {
    itemId: Schema.String,
    containerId: Schema.String,
    index: Schema.Number,
  },
  ResolvedKeyboardMove: { targetContainerId: Schema.String, targetIndex: Schema.Number },
  ConfirmedKeyboardDrop: {},
  PressedArrowKey: { direction: Direction },
});
export type DragEvent = typeof DragEvent.Type;

export interface Reordered {
  readonly _tag: 'Reordered';
  readonly itemId: string;
  readonly fromContainerId: string;
  readonly fromIndex: number;
  readonly toContainerId: string;
  readonly toIndex: number;
}
export type DragOutcome = Reordered | { readonly _tag: 'Cancelled' };

/** What a step asks the caller to run, besides the next model. */
export interface DragStep {
  readonly model: DragModel;
  /** Focus this draggable. */
  readonly focus?: string;
  /** Resolve a keyboard move against the DOM, then send ResolvedKeyboardMove. */
  readonly resolve?: {
    readonly itemId: string;
    readonly containerId: string;
    readonly index: number;
    readonly direction: Direction;
  };
  readonly outcome?: DragOutcome;
}

export const DEFAULT_ACTIVATION_THRESHOLD = 5;

export function initDrag(config: {
  readonly id: string;
  readonly orientation?: Orientation;
  readonly activationThreshold?: number;
}): DragModel {
  return {
    id: config.id,
    orientation: config.orientation ?? 'Vertical',
    activationThreshold: config.activationThreshold ?? DEFAULT_ACTIVATION_THRESHOLD,
    dragState: { _tag: 'Idle' },
  };
}

const idle = (model: DragModel): DragModel => ({ ...model, dragState: { _tag: 'Idle' } });

export function stepDrag(model: DragModel, event: DragEvent): DragStep {
  const state = model.dragState;
  switch (event._tag) {
    case 'PressedDraggable':
      return {
        model: {
          ...model,
          dragState: {
            _tag: 'Pending',
            itemId: event.itemId,
            containerId: event.containerId,
            index: event.index,
            origin: { screenX: event.screenX, screenY: event.screenY },
          },
        },
      };
    case 'MovedPointer': {
      const current = { clientX: event.clientX, clientY: event.clientY };
      if (state._tag === 'Pending') {
        const distance = Math.hypot(
          event.screenX - state.origin.screenX,
          event.screenY - state.origin.screenY,
        );
        if (distance < model.activationThreshold) return { model };
        return {
          model: {
            ...model,
            dragState: {
              _tag: 'Dragging',
              itemId: state.itemId,
              sourceContainerId: state.containerId,
              sourceIndex: state.index,
              origin: state.origin,
              current,
              dropTarget: event.dropTarget,
            },
          },
        };
      }
      if (state._tag === 'Dragging')
        return {
          model: { ...model, dragState: { ...state, current, dropTarget: event.dropTarget } },
        };
      return { model };
    }
    case 'ReleasedPointer':
      if (state._tag === 'Pending') return { model: idle(model) };
      if (state._tag === 'Dragging')
        return {
          model: idle(model),
          outcome: state.dropTarget
            ? {
                _tag: 'Reordered',
                itemId: state.itemId,
                fromContainerId: state.sourceContainerId,
                fromIndex: state.sourceIndex,
                toContainerId: state.dropTarget.containerId,
                toIndex: state.dropTarget.index,
              }
            : { _tag: 'Cancelled' },
        };
      return { model };
    case 'CancelledDrag':
      return {
        model: idle(model),
        ...(state._tag === 'KeyboardDragging' ? { focus: state.itemId } : {}),
        ...(state._tag === 'Dragging' || state._tag === 'KeyboardDragging'
          ? { outcome: { _tag: 'Cancelled' } as const }
          : {}),
      };
    case 'ActivatedKeyboardDrag':
      return {
        model: {
          ...model,
          dragState: {
            _tag: 'KeyboardDragging',
            itemId: event.itemId,
            sourceContainerId: event.containerId,
            sourceIndex: event.index,
            targetContainerId: event.containerId,
            targetIndex: event.index,
          },
        },
      };
    case 'ResolvedKeyboardMove':
      return state._tag === 'KeyboardDragging'
        ? {
            model: {
              ...model,
              dragState: {
                ...state,
                targetContainerId: event.targetContainerId,
                targetIndex: event.targetIndex,
              },
            },
            focus: state.itemId,
          }
        : { model };
    case 'ConfirmedKeyboardDrop':
      return state._tag === 'KeyboardDragging'
        ? {
            model: idle(model),
            focus: state.itemId,
            outcome: {
              _tag: 'Reordered',
              itemId: state.itemId,
              fromContainerId: state.sourceContainerId,
              fromIndex: state.sourceIndex,
              toContainerId: state.targetContainerId,
              toIndex: state.targetIndex,
            },
          }
        : { model };
    case 'PressedArrowKey':
      return state._tag === 'KeyboardDragging'
        ? {
            model,
            resolve: {
              itemId: state.itemId,
              containerId: state.targetContainerId,
              index: state.targetIndex,
              direction: event.direction,
            },
          }
        : { model };
  }
}

/** Pointer drag pending or under way: the document pointer listeners run. */
export const pointerActive = (model: DragModel) =>
  model.dragState._tag === 'Pending' || model.dragState._tag === 'Dragging';
/** Any drag but idle: Escape cancels it. */
export const dragActive = (model: DragModel) => model.dragState._tag !== 'Idle';
export const keyboardActive = (model: DragModel) => model.dragState._tag === 'KeyboardDragging';
/** A pointer or keyboard drag is under way. */
export const isDragging = (model: DragModel) =>
  model.dragState._tag === 'Dragging' || model.dragState._tag === 'KeyboardDragging';
/** The item being dragged or pending, if any. */
export const draggedItemId = (model: DragModel): string | undefined =>
  model.dragState._tag === 'Idle' ? undefined : model.dragState.itemId;
/** The current drop target: the pointer's, or the keyboard drag's position. */
export function dropTargetOf(model: DragModel): DropTarget | undefined {
  const state = model.dragState;
  if (state._tag === 'Dragging') return state.dropTarget ?? undefined;
  if (state._tag === 'KeyboardDragging')
    return { containerId: state.targetContainerId, index: state.targetIndex };
  return undefined;
}
/** The fixed-position style of a pointer drag's ghost. */
export function ghostStyle(model: DragModel): Record<string, string> | undefined {
  const state = model.dragState;
  return state._tag === 'Dragging'
    ? {
        position: 'fixed',
        top: '0',
        left: '0',
        transform: `translate3d(${state.current.clientX}px, ${state.current.clientY}px, 0)`,
        'pointer-events': 'none',
        'z-index': '9999',
      }
    : undefined;
}

/** The arrow key's drag direction. */
export const arrowDirection = (key: string): Direction | undefined =>
  key === 'ArrowUp'
    ? 'Up'
    : key === 'ArrowDown'
      ? 'Down'
      : key === 'ArrowLeft'
        ? 'Left'
        : key === 'ArrowRight'
          ? 'Right'
          : undefined;

/** The keyboard drag event a keydown on the document means, if any. Space
 * and Enter drop; Tab moves between containers; arrows move. A keydown the
 * draggable already took (the activating Space) is skipped. */
export function keyboardDragEvent(event: {
  readonly key: string;
  readonly shiftKey: boolean;
  readonly defaultPrevented: boolean;
}): DragEvent | undefined {
  if (event.defaultPrevented) return undefined;
  if (event.key === 'Tab')
    return {
      _tag: 'PressedArrowKey',
      direction: event.shiftKey ? 'PreviousContainer' : 'NextContainer',
    };
  if (event.key === ' ' || event.key === 'Enter') return { _tag: 'ConfirmedKeyboardDrop' };
  const direction = arrowDirection(event.key);
  return direction ? { _tag: 'PressedArrowKey', direction } : undefined;
}

export const optionOfDropTarget = (target: DropTarget | null) => Option.fromNullishOr(target);
