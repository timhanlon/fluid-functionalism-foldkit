// The docs highlighter, kept out of the public CodeBlock as Foldkit's
// highlighted.ts is: it loads Shiki, which an installed CodeBlock never needs.
import type { Html } from '@effect/ui/html';
import { domMount } from '../dom-mount';
import { mountHighlight, mountReaderIntent } from '../../shared/code-block/behaviour';
import * as codeStyle from '../../shared/code-block/classes';

/** Shows the plain source, then Shiki's markup once it loads. */
export const Highlight = domMount('Highlight', mountHighlight);
/** Warms the highlighter when a reader reaches the preview header. */
export const WarmHighlighter = domMount('WarmHighlighter', mountReaderIntent);

/** The mounted highlighter owns this empty element; the view owns its
 * source and geometry. */
export function Highlighted<Msg>(
  h: Html.H<Msg>,
  props: {
    readonly code: string;
    readonly language?: 'typescript' | 'tsx';
    readonly minHeight?: string;
  },
) {
  return h.div
    .attr('data-slot', 'code-highlight')
    .class(codeStyle.highlight)
    .attr('data-source', props.code)
    .attr('data-language', props.language ?? 'typescript')
    .style({ '--code-min-height': props.minHeight ?? '120px' })
    .onMount(Highlight({}));
}

export function ReaderIntent<Msg>(h: Html.H<Msg>) {
  return h.span
    .key('code-reader-intent')
    .style({ display: 'none' })
    .attr('aria-hidden', 'true')
    .onMount(WarmHighlighter({}));
}
