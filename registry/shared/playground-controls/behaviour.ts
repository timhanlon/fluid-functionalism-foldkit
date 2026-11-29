import { shapeRadius } from '../shape';
import { mountHover } from '../../../src/fluid-hover/engine';

/** The rows' hover fill, and in the rail, hiding the panel while its
 * preview is off screen. */
export function mountPlaygroundControls(
  element: HTMLElement,
  { previewId, observePreview }: { readonly previewId: string; readonly observePreview: boolean },
): () => void {
  const rows = element.querySelector<HTMLElement>('.ff-playground-rows') ?? element;
  const hover = mountHover(rows, {
    itemSelector: '.ff-playground-field .ff-select-trigger,.ff-playground-switch',
    nearest: true,
    axis: 'y',
    keyboardNavigation: false,
    radius: () => `${shapeRadius(element.dataset.radius, 8, 20, 1)}px`,
  });
  const preview = document.getElementById(previewId);
  const observer =
    observePreview && preview
      ? new IntersectionObserver(
          ([entry]) => {
            element.dataset.shown = String(!!entry?.isIntersecting);
            element.inert = !entry?.isIntersecting;
          },
          { rootMargin: '0px 0px -20% 0px' },
        )
      : undefined;
  if (preview) observer?.observe(preview);
  return () => {
    observer?.disconnect();
    hover.dispose();
  };
}

/** Source PlaygroundPanel filters freely composed rows by their section,
 * label and selected value. The query is Model state; this scoped Mount
 * applies it to the caller's opaque, dynamically changing control views. */
function apply(rows: HTMLElement, query: string) {
  const q = query.trim().toLowerCase();
  let section = '',
    title: HTMLElement | null = null,
    used = false;
  let divider: HTMLElement | null = null,
    before = false,
    total = 0,
    shown = 0;
  const extras: { element: HTMLElement; divider: HTMLElement | null }[] = [];
  const close = () => {
    if (title) title.hidden = !used;
  };
  for (const element of [...rows.children] as HTMLElement[]) {
    if (element.tagName === 'HR') {
      close();
      title = null;
      section = '';
      element.hidden = true;
      divider = element;
      continue;
    }
    if (element.tagName === 'H3') {
      close();
      title = element;
      used = false;
      section = element.textContent?.toLowerCase() ?? '';
      continue;
    }
    const controls = element.matches('.ff-playground-switch')
      ? [element]
      : [...element.querySelectorAll<HTMLElement>('.ff-select-trigger,.ff-playground-switch')];
    if (!controls.length) {
      extras.push({ element, divider });
      divider = null;
      continue;
    }
    total++;
    const text = [
      element.querySelector(':scope > span')?.textContent,
      ...controls.map((control) =>
        control.matches('.ff-playground-switch')
          ? control.querySelector('.ff-switch-label')?.textContent
          : control.textContent,
      ),
    ]
      .join(' ')
      .toLowerCase();
    const match = !q || section.includes(q) || text.includes(q);
    element.hidden = !match;
    if (!match) continue;
    shown++;
    used = true;
    if (divider && before) divider.hidden = false;
    divider = null;
    before = true;
  }
  close();
  for (const extra of extras) {
    extra.element.hidden = shown === 0;
    if (extra.divider) extra.divider.hidden = shown === 0;
  }
  return { total, shown };
}

/** Applies `data-search-query` to the rows as they change, reports the
 * counts, and focuses the search on `/`. */
export function mountPlaygroundSearch(
  element: HTMLElement,
  counted: (query: string, total: number, shown: number) => void,
): () => void {
  const rows = element.querySelector<HTMLElement>('.ff-playground-rows');
  const input = element.querySelector<HTMLInputElement>('[data-play-search]');
  if (!rows) return () => {};
  let last = '';
  const sync = () => {
    const query = element.dataset.searchQuery ?? '';
    const counts = apply(rows, query);
    const signature = `${query}:${counts.total}:${counts.shown}`;
    if (last !== signature) {
      last = signature;
      counted(query, counts.total, counts.shown);
    }
  };
  sync();
  const observer = new MutationObserver(sync);
  observer.observe(rows, { childList: true, subtree: true, characterData: true });
  observer.observe(element, { attributes: true, attributeFilter: ['data-search-query'] });
  const key = (event: KeyboardEvent) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (
      event.key !== '/' ||
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      target?.matches('input,textarea,[contenteditable=true]') ||
      target?.closest('[role=listbox],[role=menu],[role=dialog],[role=combobox],[role=option]') ||
      element.inert ||
      element.dataset.searchable !== 'true' ||
      !input?.offsetParent
    )
      return;
    event.preventDefault();
    input.focus();
    input.select();
  };
  document.addEventListener('keydown', key);
  return () => {
    observer.disconnect();
    document.removeEventListener('keydown', key);
  };
}
