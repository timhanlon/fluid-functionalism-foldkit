import type { Html } from '@effect/ui/html';
import { splitKeys } from '../../shared/key-cap/keys';
import '../../shared/key-cap/styles.css';
export { splitKeys };
export type Tone = 'default' | 'inverted';
export interface KeyCapProps {
  readonly tone?: Tone;
  readonly className?: string;
}

/** One key. A lone non-alphanumeric character renders as a glyph. */
export function KeyCap<Msg>(h: Html.H<Msg>, key: string, props: KeyCapProps = {}) {
  return h.kbd
    .class('ff-key-cap', props.className)
    .attrs({ 'data-tone': props.tone ?? 'default', 'data-glyph': String(!/[a-z0-9]/i.test(key)) })
    .children(key);
}

/** A combo such as `mod+k`, or explicit key names with spaces as an array. */
export function KeyCaps<Msg>(
  h: Html.H<Msg>,
  props: KeyCapProps & { readonly keys: string | readonly string[] },
) {
  const keys = typeof props.keys === 'string' ? splitKeys(props.keys) : props.keys;
  return h.span
    .class('ff-key-caps', props.className)
    .children(
      keys.map((key, index) => KeyCap(h, key, { tone: props.tone }).key(`${key}-${index}`)),
    );
}
