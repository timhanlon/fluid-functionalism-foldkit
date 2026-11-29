const batchSize = 30;

export function admittedRows<Row extends { readonly id: string }>(
  rows: readonly Row[],
  mounted: readonly string[],
): readonly Row[] {
  if (rows.length <= batchSize) return rows;
  const held = new Set(mounted);
  let fresh = 0;
  return rows.filter((row) => held.has(row.id) || fresh++ < batchSize);
}

export function admissionIds<Row extends { readonly id: string }>(
  allRows: readonly Row[],
  rows: readonly Row[],
  mounted: readonly string[],
  loading: boolean,
): string | undefined {
  const ids = loading || allRows.length <= batchSize ? [] : rows.map((row) => row.id);
  const held = new Set(mounted);
  return ids.length === held.size && ids.every((id) => held.has(id))
    ? undefined
    : JSON.stringify(ids);
}

export function mountAdmission(root: HTMLElement, report: (ids: string[]) => void) {
  let frame = 0;
  const read = () => {
    cancelAnimationFrame(frame);
    if (!root.hasAttribute('data-row-admission')) return;
    frame = requestAnimationFrame(() => {
      const value = root.dataset.rowAdmission;
      if (value !== undefined) report(JSON.parse(value));
    });
  };
  const watcher = new MutationObserver(read);
  watcher.observe(root, { attributes: true, attributeFilter: ['data-row-admission'] });
  read();
  return () => {
    watcher.disconnect();
    cancelAnimationFrame(frame);
  };
}
