// The DataTable's utility columns, shared by the Foldkit and Effect UI ports.
import type { ColumnDef } from './types';

export const selectColumn = <T>(): ColumnDef<T> => ({
  id: 'select',
  header: '',
  size: 28,
  minSize: 28,
  maxSize: 28,
  enableSorting: false,
  enableResizing: false,
  enableHiding: false,
});
export const rowHandleColumn = <T>(): ColumnDef<T> => ({
  id: 'drag',
  header: '',
  size: 20,
  minSize: 20,
  maxSize: 20,
  enableSorting: false,
  enableResizing: false,
  enableHiding: false,
});
export const rowActionsColumn = <T>(): ColumnDef<T> => ({
  id: 'actions',
  header: '',
  size: 36,
  minSize: 36,
  maxSize: 36,
  enableSorting: false,
  enableResizing: false,
  enableHiding: false,
});
