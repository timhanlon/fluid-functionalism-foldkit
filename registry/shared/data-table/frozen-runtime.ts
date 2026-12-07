// Adapted from Fluid Functionalism f801409, registry/default/data-table.tsx.
import type { HighlightFrame } from '../table/properties';
import { bottomFade, fadeEdgeClass, fadeGradient, fadeHairline, frozenParts } from './classes';

const projections = new WeakMap<
  HTMLElement,
  { frame: (box: HighlightFrame) => void; layout: () => void }
>();
export const frozenMirrorIds = (id: string) => [`${id}-pin-left`, `${id}-pin-right`];
/** The native surface argument keeps this callback scoped, including in a
 * ShadowRoot. No native nodes or animation values enter Model. */
export function highlightFrame(box: HighlightFrame, viewport: HTMLElement) {
  projections.get(viewport)?.frame(box);
}
/** Keep the frozen paint on the same pre-animation layout as Table's fills. */
export function refreshLayout(viewport: HTMLElement) {
  projections.get(viewport)?.layout();
}
/** Source pin overlays and fade compensation sit outside the masked viewport.
 * Layout is sampled on layout changes; live hover frames only write paint. */
export function mountFrozen(host: HTMLElement): () => void {
  const frame = host.parentElement;
  const viewport = frame?.querySelector<HTMLElement>(':scope > [data-table-root]');
  const table = viewport?.querySelector<HTMLElement>(':scope > table');
  if (!frame || !viewport || !table) return () => {};
  const doc = host.ownerDocument;
  const make = (parent: HTMLElement, className: string, side?: string) => {
    const node = doc.createElement('div');
    node.className = className;
    if (side) node.dataset.side = side;
    parent.append(node);
    return node;
  };
  const part = (parent: HTMLElement, name: keyof typeof frozenParts, side?: string) => {
    const node = make(parent, frozenParts[name], side);
    node.dataset.part = name;
    if (name === 'fade-band' && side) node.classList.add(fadeEdgeClass(side));
    return node;
  };
  const back = part(host, 'fade-plane');
  const backRide = part(back, 'ride');
  const bands = part(backRide, 'selection-fades');
  const fadeHover = part(backRide, 'hover-band');
  for (const side of ['left', 'right']) part(fadeHover, 'fade-band', side);
  const front = part(host, 'pin-plane');
  // First: the fills below draw over the carried box as they draw over a
  // row's own, and the bottom fade covers it as it covers the row.
  const markerBand = part(front, 'marker-band');
  const markerRide = part(markerBand, 'ride');
  const markerHover = part(markerRide, 'hover-band');
  const markerHost = part(markerHover, 'marker-host');
  const fade = make(front, bottomFade);
  fade.dataset.slot = 'data-table-bottom-fade';
  make(fade, fadeGradient);
  make(fade, fadeHairline);
  const bottomFills = part(front, 'bottom-fills');
  const bottomRide = part(bottomFills, 'ride');
  const bottomRuns = part(bottomRide, 'bottom-runs');
  const bottomHover = part(bottomRide, 'bottom-hover');
  const mirrors = ['left', 'right'].map((side) => {
    const clip = part(front, 'pin-clip', side);
    const rider = part(clip, 'ride');
    return part(rider, 'pin-mirror', side);
  });
  const hoverRide = part(front, 'ride');
  const pinHover = part(hoverRide, 'hover-band');
  for (const side of ['left', 'right']) part(pinHover, 'pin-hover', side);
  const riders = [
    backRide,
    hoverRide,
    markerRide,
    bottomRide,
    ...mirrors.map((node) => node.parentElement!),
  ];
  const properties = new Map<string, string>();
  const set = (key: string, value: string) => {
    if (!properties.has(key)) properties.set(key, frame.style.getPropertyValue(key));
    if (frame.style.getPropertyValue(key) !== value) frame.style.setProperty(key, value);
  };
  const flag = (name: string, on: boolean) => {
    const value = String(on);
    if (frame.getAttribute(name) !== value) frame.setAttribute(name, value);
  };
  const readScroll = (box = viewport.getBoundingClientRect()) => {
    const {
      scrollLeft,
      scrollTop,
      scrollWidth,
      scrollHeight,
      clientWidth,
      clientHeight,
      clientTop,
    } = viewport;
    const head = table.querySelector('thead th')?.getBoundingClientRect();
    return {
      scrollTop,
      scrolledRight: scrollLeft > 0.5,
      moreRight: scrollWidth - clientWidth - scrollLeft > 0.5,
      moreBelow: scrollHeight - clientHeight - scrollTop > 0.5,
      headHeight: head ? Math.max(0, Math.min(clientHeight, head.bottom - box.top - clientTop)) : 0,
    };
  };
  const paintScroll = ({
    scrollTop,
    scrolledRight,
    moreRight,
    moreBelow,
    headHeight,
  }: ReturnType<typeof readScroll>) => {
    flag('data-x-start', scrolledRight);
    flag('data-x-end', moreRight);
    flag('data-y-start', scrollTop > 0.5);
    frame.toggleAttribute('data-more-below', moreBelow);
    // A scroll timeline takes precedence over the inline fallback where supported.
    for (const rider of riders) rider.style.transform = `translateY(${-scrollTop}px)`;
    set('--ff-head', `${headHeight}px`);
  };
  const scroll = () => paintScroll(readScroll());
  let disposed = false,
    signature = '';
  const observed = new Set<Element>();
  const resize = new ResizeObserver(() => layout());
  const layout = () => {
    if (disposed) return;
    const box = viewport.getBoundingClientRect(),
      outer = frame.getBoundingClientRect();
    const left = [...table.querySelectorAll<HTMLElement>('thead th[data-pinned="left"]')];
    const right = [...table.querySelectorAll<HTMLElement>('thead th[data-pinned="right"]')];
    const targets = new Set<Element>([
      viewport,
      table,
      ...left,
      ...right,
      ...table.querySelectorAll('thead th:first-child'),
    ]);
    for (const target of observed)
      if (!targets.has(target)) {
        resize.unobserve(target);
        observed.delete(target);
      }
    for (const target of targets)
      if (!observed.has(target)) {
        observed.add(target);
        resize.observe(target);
      }
    const width = viewport.clientWidth,
      total = table.offsetWidth;
    // Used CSS widths include flexible columns and fractional resizing,
    // without mistaking a temporary FLIP translation for frozen width.
    const cellWidth = (cell: HTMLElement) => {
      const style = doc.defaultView!.getComputedStyle(cell);
      const width = Number.parseFloat(style.width);
      if (!Number.isFinite(width)) return cell.offsetWidth;
      return style.boxSizing === 'border-box'
        ? width
        : width +
            Number.parseFloat(style.paddingLeft) +
            Number.parseFloat(style.paddingRight) +
            Number.parseFloat(style.borderLeftWidth) +
            Number.parseFloat(style.borderRightWidth);
    };
    const pinLeft = left.reduce((sum, cell) => sum + cellWidth(cell), 0);
    const pinRight = right.reduce((sum, cell) => sum + cellWidth(cell), 0);
    const selected = new Set((viewport.dataset.selectedIndices ?? '').split(',').filter(Boolean));
    const runs: { top: number; bottom: number }[] = [];
    for (const row of table.querySelectorAll<HTMLElement>('tbody tr[data-fluid-hover-index]')) {
      if (!selected.has(row.dataset.fluidHoverIndex!)) continue;
      let top = row.offsetTop,
        parent = row.offsetParent;
      while (parent instanceof HTMLElement && parent !== viewport && viewport.contains(parent)) {
        top += parent.offsetTop + parent.clientTop;
        parent = parent.offsetParent;
      }
      const bottom = top + row.offsetHeight,
        last = runs.at(-1);
      if (last && Math.abs(last.bottom - top) < 1) last.bottom = bottom;
      else runs.push({ top, bottom });
    }
    const scrollState = readScroll(box);
    const height = viewport.clientHeight;
    const scrollRange = Math.max(0, viewport.scrollHeight - height);
    const leftOffset = box.left + viewport.clientLeft - outer.left;
    const topOffset = box.top + viewport.clientTop - outer.top;
    set('--pin-l', `${pinLeft}px`);
    set('--pin-r', `${pinRight}px`);
    set('--ff-scroll-y', `${scrollRange}px`);
    set('--view-width', `${width}px`);
    set('--view-height', `${height}px`);
    set('--view-left', `${leftOffset}px`);
    set('--view-top', `${topOffset}px`);
    flag('data-frozen-left', left.length > 0);
    flag('data-frozen-right', right.length > 0);
    const ids = frozenMirrorIds(viewport.dataset.frozenId ?? '');
    mirrors.forEach((mirror, index) => {
      if (mirror.id !== ids[index]) mirror.id = ids[index]!;
      mirror.style.width = `${total}px`;
      mirror.style.transform = `translateX(${index === 0 ? 0 : pinRight - total}px)`;
    });
    const next = JSON.stringify(runs);
    // Rebuilt only when the selected runs change (upstream bandsKey).
    if (next !== signature) {
      signature = next;
      bottomRuns.replaceChildren(
        ...runs.map((run) => {
          const band = doc.createElement('div');
          band.className = frozenParts['bottom-run'];
          band.style.top = `${run.top}px`;
          band.style.height = `${run.bottom - run.top}px`;
          return band;
        }),
      );
      bands.replaceChildren(
        ...runs.flatMap((run) =>
          ['left', 'right'].map((side) => {
            const band = doc.createElement('div');
            band.className = frozenParts['fade-band'];
            band.classList.add(fadeEdgeClass(side));
            band.dataset.part = 'fade-band';
            band.dataset.side = side;
            band.style.top = `${run.top}px`;
            band.style.height = `${run.bottom - run.top}px`;
            return band;
          }),
        ),
      );
    }
    paintScroll(scrollState);
    carry();
  };
  // The box and grip the highlight carries, copied from Table's marker
  // carrier while a frozen leading column covers the carrier's own.
  const carrier = viewport.querySelector<HTMLElement>(':scope > [data-slot=table-marker-carrier]');
  const store = viewport.querySelector<HTMLElement>(':scope > [data-slot=table-markers]');
  let carried = '';
  const carry = () => {
    const pinned = (column: string) =>
      !!table.querySelector(`thead th[data-column="${column}"][data-pinned="left"]`);
    const has = (slot: string) =>
      !!store?.querySelector(`[data-slot=${slot}]`) ||
      !!carrier?.querySelector(`[data-slot=${slot}]`);
    const box = pinned('select') && has('data-table-marker-check');
    const grip = pinned('drag') && has('data-table-marker-grip');
    frame.toggleAttribute('data-carry-box', box);
    frame.toggleAttribute('data-carry-grip', grip);
    const source = box || grip ? carrier?.firstElementChild : null;
    const html = source ? `${box}${grip}${source.outerHTML}` : '';
    if (html === carried) return ownMarkers();
    carried = html;
    if (!source) {
      markerHost.replaceChildren();
      return;
    }
    const copy = source.cloneNode(true) as HTMLElement;
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
    if (!box) copy.querySelector('[data-slot=data-table-marker-check]')?.remove();
    if (!grip) copy.querySelector('[data-slot=data-table-marker-grip]')?.remove();
    markerHost.replaceChildren(copy);
    ownMarkers();
  };
  // Each carried marker steps aside where the row shows its own: the
  // pointer on its box (or on the row, which shows its grip), or keyboard
  // focus in the row. Read from the DOM on pointer and focus events. All of
  // it hides while a field in the body is being typed in.
  const ownMarkers = () => {
    const index = markerHost.querySelector<HTMLElement>('[data-table-hover-marker]')?.dataset
      .tableHoverMarker;
    const row =
      index === undefined
        ? null
        : table.querySelector<HTMLElement>(`tbody tr[data-fluid-hover-index="${index}"]`);
    const focused =
      !!row && (row.matches(':focus-visible') || !!row.querySelector(':focus-visible'));
    const ownBox =
      focused || !!row?.querySelector('td[data-column=select] [data-slot=checkbox-item]:hover');
    const ownGrip = focused || !!row?.matches(':hover');
    const check = markerHost.querySelector<HTMLElement>('[data-slot=data-table-marker-check]');
    const handle = markerHost.querySelector<HTMLElement>('[data-slot=data-table-marker-grip]');
    if (check) check.style.opacity = ownBox ? '0' : '';
    if (handle) handle.style.opacity = ownGrip ? '0' : '';
    const active = viewport.ownerDocument.activeElement;
    const typing =
      active instanceof HTMLElement &&
      table.contains(active) &&
      !!active.closest('tbody') &&
      active.matches('input,textarea,[contenteditable="true"]');
    markerBand.style.visibility = typing ? 'hidden' : '';
  };
  const carrierObserver = new MutationObserver(() => carry());
  if (carrier)
    carrierObserver.observe(carrier, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-shown', 'data-table-hover-marker'],
    });
  const pointerEvents = ['pointerover', 'pointerout', 'focusin', 'focusout'] as const;
  // On focusout the focus has already left (and lands with focusin).
  const refreshOwn = () => queueMicrotask(ownMarkers);
  for (const type of pointerEvents) viewport.addEventListener(type, refreshOwn);
  const observer = new MutationObserver((records) => {
    if (
      records.some(
        (record) =>
          record.type === 'attributes' ||
          [...record.addedNodes, ...record.removedNodes].some(
            (node) =>
              node instanceof Element &&
              !node.matches('[data-table-closing]') &&
              (node.matches('thead,tbody,tr,th,td') || node.querySelector('tr,th,td')),
          ),
      )
    )
      layout();
  });
  observer.observe(viewport, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      'data-selected-indices',
      'data-pinned',
      'data-frozen-id',
      'data-size',
      'data-radius',
      'data-snap-key',
    ],
  });
  const projection = {
    layout: () => {
      // The synchronous expansion refresh already covers the pending DOM patch.
      observer.takeRecords();
      layout();
    },
    frame: (box: HighlightFrame) => {
      for (const band of [fadeHover, pinHover, bottomHover, markerHover])
        Object.assign(band.style, {
          transform: `translateY(${box.y}px)`,
          height: `${box.height}px`,
          opacity: String(box.opacity),
        });
    },
  };
  projections.set(viewport, projection);
  viewport.addEventListener('scroll', scroll, { passive: true });
  layout();
  return () => {
    disposed = true;
    projections.delete(viewport);
    observer.disconnect();
    carrierObserver.disconnect();
    for (const type of pointerEvents) viewport.removeEventListener(type, refreshOwn);
    resize.disconnect();
    viewport.removeEventListener('scroll', scroll);
    back.remove();
    front.remove();
    for (const [name, value] of properties)
      value ? frame.style.setProperty(name, value) : frame.style.removeProperty(name);
    for (const name of [
      'data-x-start',
      'data-x-end',
      'data-y-start',
      'data-more-below',
      'data-frozen-left',
      'data-frozen-right',
      'data-carry-box',
      'data-carry-grip',
    ])
      frame.removeAttribute(name);
  };
}
