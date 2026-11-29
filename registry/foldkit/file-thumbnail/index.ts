import type { Attribute, ChildAttribute, Html, HtmlBuilder } from 'foldkit/html';
import {
  attachmentIdentity,
  attachmentName,
  attachmentType,
  type Attachment,
} from '../../shared/file-thumbnail/types';
import { Mounted } from './runtime';
import {
  thumbnailClass,
  loadingClass,
  spinnerClass,
  fallbackClass,
} from '../../shared/file-thumbnail/classes';
export { loadPdfjs, renderPdfFirstPage, setPdfWorkerSrc } from '../../shared/file-thumbnail/pdf';
export type { Attachment, RemoteFile } from '../../shared/file-thumbnail/types';
export interface Props<Message> {
  readonly className?: string;
  readonly file: Attachment;
  readonly size: number;
  readonly radius?: number;
  readonly shape?: 'rounded' | 'pill' | 'sharp';
  readonly attributes?: readonly (Attribute<Message> | ChildAttribute)[];
}
export function view<Message>(props: Props<Message>, h: HtmlBuilder<Message>): Html {
  const type = attachmentType(props.file);
  const kind =
    type === 'image' || type.startsWith('image/')
      ? 'image'
      : !('url' in props.file) && type === 'application/pdf'
        ? 'pdf'
        : 'file';
  return h.div(
    [
      h.Class(thumbnailClass(props.shape, props.className)),
      h.DataAttribute('file', attachmentIdentity(props.file)),
      h.DataAttribute('kind', kind),
      h.DataAttribute('size', String(props.size)),
      h.DataAttribute('shape', props.shape ?? 'rounded'),
      { _tag: 'Prop', key: 'ffThumbnailFile', value: props.file },
      h.Style({
        width: `${props.size}px`,
        height: `${props.size}px`,
        ...(props.radius === undefined ? {} : { borderRadius: `${props.radius}px` }),
      }),
      h.OnMount(Mounted()),
      ...(props.attributes ?? []),
    ],
    [
      h.div([h.DataAttribute('thumbnail-preview', '')], []),
      h.div(
        [
          h.Class(loadingClass),
          h.DataAttribute('thumbnail-loading', ''),
          h.Hidden(kind === 'file'),
        ],
        [h.div([h.Class(spinnerClass), h.AriaLabel('Loading preview'), h.Role('status')], [])],
      ),
      h.div(
        [
          h.Class(fallbackClass),
          h.DataAttribute('thumbnail-fallback', ''),
          h.Hidden(kind !== 'file'),
          h.Role('img'),
          h.AriaLabel(attachmentName(props.file)),
        ],
        [
          h.svg(
            [
              h.Width(String(Math.max(16, props.size * 0.35))),
              h.Height(String(Math.max(16, props.size * 0.35))),
              h.ViewBox('0 0 24 24'),
              h.Fill('none'),
              h.Stroke('currentColor'),
              h.StrokeWidth('1.5'),
              h.StrokeLinecap('round'),
              h.StrokeLinejoin('round'),
              h.AriaHidden(true),
            ],
            [
              h.path([h.D('M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z')], []),
              h.path([h.D('M14 3v5h5')], []),
            ],
          ),
        ],
      ),
    ],
  );
}
