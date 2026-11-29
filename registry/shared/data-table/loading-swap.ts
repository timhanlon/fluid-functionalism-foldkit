import { animate, type AnimationPlaybackControls } from 'motion';
import { spring } from '../motion';

const swapMs = 400;

/** Retain the outgoing bars over the newly committed cells for one reveal. */
export function mountLoadingSwap(root: HTMLElement): () => void {
  const own = (element: Element) => element.closest('[data-ff-table]') === root;
  let loading = false;
  let bars: HTMLElement[][] = [];
  let clearSwap: (() => void) | undefined;
  const read = () => {
    const next = root.dataset.loading === 'true';
    if (next === loading) return;
    loading = next;
    clearSwap?.();
    clearSwap = undefined;
    if (loading) {
      bars = [...root.querySelectorAll('tbody tr')]
        .filter(own)
        .map((row) =>
          [...row.querySelectorAll<HTMLElement>('[data-slot="data-table-skeleton-slot"]')].map(
            (bar) => bar.cloneNode(true) as HTMLElement,
          ),
        );
      return;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      bars = [];
      return;
    }

    const animations: AnimationPlaybackControls[] = [];
    const overlays: HTMLElement[] = [];
    const rows = [...root.querySelectorAll<HTMLTableRowElement>('tbody tr[data-row-id]')].filter(
      own,
    );
    for (const [index, row] of rows.entries()) {
      for (const [column, cell] of [...row.cells].entries()) {
        const bar = bars[index]?.[column];
        if (!bar || ['actions', 'drag'].includes(cell.dataset.column ?? '')) continue;
        const padding = getComputedStyle(cell);
        bar.style.cssText = `position:absolute;inset:0;padding-inline:${padding.paddingInlineStart} ${padding.paddingInlineEnd};height:100%;pointer-events:none`;
        bar.setAttribute('aria-hidden', 'true');
        for (const item of cell.dataset.column === 'select' ? [] : cell.children) {
          if (item instanceof HTMLElement && getComputedStyle(item).position !== 'absolute')
            animations.push(
              animate(item, { opacity: [0, 1] }, { ...spring.moderate, delay: 0.06 }),
            );
        }
        cell.appendChild(bar);
        overlays.push(bar);
        animations.push(animate(bar, { opacity: [1, 0] }, spring.moderate));
      }
    }
    bars = [];
    const timer = setTimeout(() => clearSwap?.(), swapMs);
    clearSwap = () => {
      clearTimeout(timer);
      animations.forEach((animation) => animation.cancel());
      overlays.forEach((overlay) => overlay.remove());
    };
  };
  const watcher = new MutationObserver(read);
  watcher.observe(root, { attributes: true, attributeFilter: ['data-loading'] });
  read();
  return () => {
    watcher.disconnect();
    clearSwap?.();
  };
}
