import type { Html, HtmlBuilder } from 'foldkit/html';
import type { Message } from './state';
export { detailFor, hasDetail } from '../../shared/calendar/day-detail';
export type Detail =
  | string
  | number
  | false
  | null
  | undefined
  | ((h: HtmlBuilder<Message>) => Html);
export type DayDetail = (date: Date) => Detail;
