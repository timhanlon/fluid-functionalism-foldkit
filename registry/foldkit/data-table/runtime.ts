import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'foldkit';
import { Message } from './state';
import { mountTable } from '../../shared/data-table/behaviour';

export { mountTable };

type RuntimeMessage = Extract<
  Message,
  {
    _tag:
      | 'ColumnResized'
      | 'ColumnsMeasured'
      | 'RowsAdmitted'
      | 'RowActivated'
      | 'RowSelected'
      | 'RowExpanded'
      | 'RowMoved'
      | 'RowDrag'
      | 'ColumnDrag'
      | 'ContextRequested'
      | 'EditStarted'
      | 'EditEnded'
      | 'Undo'
      | 'Redo'
      | 'ActionsOpened'
      | 'SelectionCleared'
      | 'ColumnMoved'
      | 'LinkEditStarted'
      | 'SelectDragStarted'
      | 'SelectDragMoved'
      | 'SelectDragEnded';
  }
>;
/** Native event/geometry work belongs to this scoped Mount. It proposes
 * Messages; the reducer remains the only owner of table state. */
export const Mounted = Mount.defineStream('DataTable.Native', {
  messages: [
    Message.ColumnResized,
    Message.ColumnsMeasured,
    Message.RowsAdmitted,
    Message.RowActivated,
    Message.RowSelected,
    Message.RowExpanded,
    Message.RowMoved,
    Message.RowDrag,
    Message.ColumnDrag,
    Message.ContextRequested,
    Message.EditStarted,
    Message.EditEnded,
    Message.Undo,
    Message.Redo,
    Message.ActionsOpened,
    Message.SelectionCleared,
    Message.ColumnMoved,
    Message.LinkEditStarted,
    Message.SelectDragStarted,
    Message.SelectDragMoved,
    Message.SelectDragEnded,
  ],
  execute: ({ element }) =>
    Stream.callback<RuntimeMessage>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          element instanceof HTMLElement
            ? mountTable(element, (message) => Queue.offerUnsafe(queue, message as RuntimeMessage))
            : () => {},
        ),
        (dispose) => Effect.sync(dispose),
      ),
    ),
});
