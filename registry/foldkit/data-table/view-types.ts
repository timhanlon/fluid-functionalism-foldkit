// Foldkit's instantiation of the shared table types: views are Foldkit `Html`.
import type { Html } from 'foldkit/html';
import type * as Shared from '../../shared/data-table/types';

export interface Action extends Shared.Action<Html> {}
export interface Props<T> extends Shared.Props<T, Html> {}
