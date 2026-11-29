/** Shows the plain source, then swaps in Shiki's markup once it loads.
 * A newer `data-source` wins over a slower, earlier result. */
export function mountHighlight(element: HTMLElement): () => void {
  const root = element;
  let revision = 0;
  const sync = () => {
    const source = root.dataset.source ?? '',
      lang = root.dataset.language === 'tsx' ? 'tsx' : 'typescript',
      current = ++revision;
    const pre = document.createElement('pre'),
      code = document.createElement('code');
    code.textContent = source.trim();
    pre.append(code);
    root.replaceChildren(pre);
    import('./highlight')
      .then((module) => module.highlight(source, lang))
      .then(
        (html) => {
          if (current === revision) root.innerHTML = html;
        },
        () => {},
      );
  };
  const observer = new MutationObserver(sync);
  observer.observe(root, { attributes: true, attributeFilter: ['data-source', 'data-language'] });
  sync();
  return () => {
    ++revision;
    observer.disconnect();
  };
}

/** Reader intent warms the highlighter on the whole preview header,
 * matching the reference's pointer and focus warm-up. */
export function mountReaderIntent(element: Element): () => void {
  const header = element.closest('[role="tablist"]')?.parentElement ?? element.parentElement;
  if (!header) return () => {};
  let wanted = false;
  const warm = () => {
    if (wanted) return;
    wanted = true;
    import('./highlight').then((module) => module.warm()).catch(() => {});
  };
  header.addEventListener('pointerenter', warm);
  header.addEventListener('focusin', warm);
  return () => {
    header.removeEventListener('pointerenter', warm);
    header.removeEventListener('focusin', warm);
  };
}
