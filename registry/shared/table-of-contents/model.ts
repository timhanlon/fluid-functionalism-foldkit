import { cn } from '../../../src/lib/utils';
import type { Radius } from '../shape';

export interface TableOfContentsItem {
  /** The id of the destination heading, without the hash. */
  readonly id: string;
  readonly label: string;
  readonly level?: 1 | 2 | 3;
}
export interface TableOfContentsProps<Msg> {
  /** Headings in document order. */
  readonly items: readonly TableOfContentsItem[];
  /** Margin where the rail sits. Defaults to left. */
  readonly side?: 'left' | 'right';
  /** Omit for scroll tracking. Pass null to mark no section. */
  readonly activeId?: string | null;
  readonly onActiveChange?: (id: string | null) => Msg;
  readonly size?: 'default' | 'compact';
  readonly radius?: Radius;
  readonly className?: string;
  readonly label?: string;
}

export const railClass = (className?: string) => cn('relative shrink-0', className);
export function attributes<Msg>(props: TableOfContentsProps<Msg>) {
  return {
    'aria-label': props.label ?? 'Table of contents',
    'data-slot': 'table-of-contents',
    'data-side': props.side ?? 'left',
    'data-size': props.size ?? 'default',
    'data-radius': props.radius ?? 'rounded',
    'data-active-id': JSON.stringify(props.activeId) ?? '',
    'data-track': String(props.activeId === undefined || !!props.onActiveChange),
    style: '--toc-count:' + props.items.length,
  };
}
export function linkAttributes<Msg>(
  props: TableOfContentsProps<Msg>,
  item: TableOfContentsItem,
  index: number,
) {
  const active = props.activeId === undefined ? index === 0 : item.id === props.activeId;
  return {
    href: '#' + item.id,
    'data-slot': 'table-of-contents-link',
    'data-toc-index': String(index),
    'data-level': String(item.level ?? 1),
    ...(active ? { 'aria-current': 'location' as const } : {}),
  };
}

export function readHeadings(root: HTMLElement, selector = 'h2, h3'): TableOfContentsItem[] {
  const seen = new Set<string>();
  const headings = Array.from(root.querySelectorAll(selector)).filter((node) => {
    if (!node.id || seen.has(node.id) || !node.textContent?.trim()) return false;
    seen.add(node.id);
    return true;
  });
  const depth = (node: Element) => Number(/^H([1-6])$/.exec(node.tagName)?.[1] ?? 1);
  const top = Math.min(...headings.map(depth));
  return headings.map((node) => ({
    id: node.id,
    label: node.textContent!.trim(),
    level: Math.min(3, depth(node) - top + 1) as 1 | 2 | 3,
  }));
}

/** Subscribe to headings in rendered or editable content. Dispose with the host mount. */
export function observeHeadings(
  root: HTMLElement,
  change: (items: readonly TableOfContentsItem[]) => void,
  selector?: string,
) {
  let previous: string | undefined;
  const read = () => {
    const items = readHeadings(root, selector);
    const key = JSON.stringify(items);
    if (key === previous) return;
    previous = key;
    change(items);
  };
  const observer = new MutationObserver(read);
  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ['id'],
  });
  read();
  return () => observer.disconnect();
}
