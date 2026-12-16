// Adapted from mickadesign/fluid-functionalism 6e9d7f79, registry/default/table-of-contents.tsx.
import { animate, type AnimationPlaybackControls } from 'motion';
import { mountHover } from '../../../src/fluid-hover/engine';
import { spring } from '../motion';
import { shapeRadius } from '../shape';
import { SURFACE_BG } from '../surface-classes';
import { elevatedSurface } from '../surface-context';

const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
function landingOf(heading: Element) {
  const margin = parseFloat(window.getComputedStyle(heading).scrollMarginTop);
  return margin > 0 ? margin : 24;
}

function landingTop(heading: HTMLElement, pane: HTMLElement | null) {
  const y = heading.getBoundingClientRect().top;
  const position = pane
    ? pane.scrollTop + (y - pane.getBoundingClientRect().top) / (drawnScale(pane) || 1)
    : scrollY + y;
  return position - landingOf(heading);
}

/** Hands focus to a heading, as the browser's own fragment navigation does,
 *  so the next Tab goes on from the section. A heading that takes no focus
 *  gets tabindex -1 for as long as it holds it. In text being edited the
 *  heading is no stop of its own (and a tabindex is the editor's to undo):
 *  the caret goes to its start instead, as an editor's outline does. The
 *  scroll under way stays the one that moves the page. */
function focusHeading(heading: HTMLElement) {
  if (heading.isContentEditable) {
    let host = heading;
    while (host.parentElement?.isContentEditable) host = host.parentElement;
    host.focus({ preventScroll: true });
    window.getSelection()?.collapse(heading, 0);
    return;
  }
  if (!heading.hasAttribute('tabindex')) {
    heading.setAttribute('tabindex', '-1');
    heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), { once: true });
  }
  // Focus moves for the next Tab, not to be pointed at: no ring round a
  // heading, where browsers honor the option (TypeScript's DOM types lag).
  const options: FocusOptions & { focusVisible?: boolean } = {
    preventScroll: true,
    focusVisible: false,
  };
  heading.focus(options);
}

/** What scrolls `element` into view: its nearest ancestor that scrolls on
 *  the y axis and holds more than it shows, or null for the window. The
 *  rail finds it from its first heading, keeps it, and looks again when the
 *  content, that element or the window resizes (subscribeView), so a pane
 *  that starts to scroll as its content grows is picked up without a prop
 *  to pass. */
function scrollerOf(element: Element | null): HTMLElement | null {
  for (let node = element?.parentElement; node; node = node.parentElement) {
    if (node === document.body || node === document.documentElement) return null;
    const { overflowY } = window.getComputedStyle(node);
    const scrolls = overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';
    if (scrolls && node.scrollHeight > node.clientHeight + 1) return node;
  }
  return null;
}

/** How much larger an element is drawn than it is laid out: 1, unless an
 *  ancestor scales it. Rects are read in drawn px and transforms are set in
 *  layout px, so every distance crosses through this. */
function drawnScale(element: HTMLElement) {
  return element.offsetHeight ? element.getBoundingClientRect().height / element.offsetHeight : 1;
}

/** Whether focus got there from the keyboard. Browsers without the selector
 *  count every focus. */
function isFocusVisible(element: Element) {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
}

export function mountTableOfContents(nav: HTMLElement, change?: (id: string | null) => void) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const panel = nav.querySelector<HTMLElement>('[data-slot=table-of-contents-panel]')!;
  const list = nav.querySelector<HTMLElement>('[data-slot=table-of-contents-list]')!;
  const surface = nav.querySelector<HTMLElement>('[data-slot=table-of-contents-surface]')!;
  let open = false;
  const hover = mountHover(list, {
    axis: 'y',
    itemSelector: '[data-toc-index]',
    keyboardNavigation: false,
    enabled: () => open,
    radius: () => shapeRadius(nav.dataset.radius) + 'px',
  });
  let links: HTMLAnchorElement[] = [],
    bars: HTMLElement[] = [],
    ids: string[] = [];
  let root: HTMLElement | null = null;
  let pitch = 10,
    row = 28,
    height = 0,
    hidden = 0,
    offset = 0;
  let inside = false,
    hold = false;
  let landing: { heading: HTMLElement; pane: HTMLElement | null; top: number } | undefined;
  let pointerY = 0,
    delay = 0,
    settle = 0,
    frame = 0,
    trailFrame = 0;
  let active: string | null = null,
    reported: string | null = null;
  let head = -2,
    tail = -2,
    goal = -2,
    spread = 0;
  let travel: AnimationPlaybackControls | undefined, zoom: AnimationPlaybackControls | undefined;
  const scroll = () => Math.round(clamp((head + 0.5) * pitch - height / 2, 0, hidden));
  const center = (i: number) => 4 + i * (row + 2) + row / 2;

  // Scale the list about the side of its first bar. Its row centres are then
  // exactly one pitch apart. Counter-scale the bars to keep their stroke fixed.
  function paint() {
    const small = pitch / (row + 2);
    const progress = reduced.matches ? Number(open || spread > 0) : spread;
    const shown = reduced.matches ? spread : Math.min(1, spread / 0.3);
    const held = list.scrollTop;
    const before = pitch / 2 - scroll() - small * (center(0) - held);
    const translate = before + (offset - before) * progress;
    const scale = small + (1 - small) * progress;
    panel.style.setProperty('--offset', translate + 'px');
    panel.style.setProperty('--zoom', String(scale));
    panel.style.setProperty('--shown', String(shown));
    const start = scroll();
    bars.forEach((bar, i) => {
      const distance = Math.max(0, Math.min(head, tail) - i, i - Math.max(head, tail));
      const tone = 1 - 0.75 * Math.min(1, distance);
      const y = (i + 0.5) * pitch - start;
      const fade = clamp(
        Math.min(start > 0 ? y / 32 : 1, start < hidden ? (height - y) / 32 : 1),
        0,
        1,
      );
      // The links move with the card, but the bars fade on their own lines.
      if (shown < 0.4) {
        const delta = (y - translate) / scale - (center(i) - held);
        bar.style.translate = progress ? '0 ' + delta + 'px' : '';
      }
      bar.style.opacity = String(tone * fade * Math.max(0, 1 - shown / 0.4));
    });
  }
  function mark(id: string | null) {
    active = id;
    links.forEach((link, i) => {
      if (ids[i] === id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    const next = ids.findIndex((key) => key === id);
    if (next === goal) return;
    travel?.stop();
    cancelAnimationFrame(trailFrame);
    const jump = goal < 0 || next < 0 || reduced.matches;
    goal = next;
    if (jump) {
      head = tail = next < 0 ? -2 : next;
      paint();
      return;
    }
    // The tail follows the previous frame's head, so a skipped frame still
    // lights every bar the head crossed.
    let last = performance.now(),
      seen = head;
    const step = (now: number) => {
      tail +=
        (seen - tail) *
        (1 - Math.exp(-clamp(now - last, 0, 32) / (spring.moderate.duration * 250)));
      last = now;
      seen = head;
      if (Math.abs(goal - tail) < 0.01 && Math.abs(goal - head) < 0.01) tail = head = goal;
      else trailFrame = requestAnimationFrame(step);
      paint();
    };
    travel = animate(head, next, {
      ...spring.fast,
      onUpdate: (value) => {
        head = value;
      },
    });
    trailFrame = requestAnimationFrame(step);
  }
  function select(id: string | null) {
    if (!nav.dataset.activeId && active !== id) mark(id);
    if (reported === id) return;
    reported = id;
    change?.(id);
  }
  function spy() {
    frame = 0;
    if (landing || nav.dataset.track !== 'true') return;
    const top = root?.getBoundingClientRect().top ?? 0;
    const scale = root ? drawnScale(root) : 1;
    let current = ids[0] ?? null;
    for (const id of ids) {
      const heading = document.getElementById(id);
      if (heading && heading.getBoundingClientRect().top <= top + landingOf(heading) * scale + 1)
        current = id;
    }
    const pane = root ?? document.scrollingElement;
    if (
      pane &&
      pane.scrollHeight > pane.clientHeight + 1 &&
      pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 1
    )
      current = ids.at(-1) ?? current;
    select(current);
  }
  const cancelLanding = () => {
    clearTimeout(settle);
    landing = undefined;
  };
  const finishLanding = () => {
    if (!landing) return;
    const { heading, pane, top } = landing;
    cancelLanding();
    // Lazy content can grow above the link while the browser scrolls. Only
    // correct a completed jump, never pull a reader back after an interruption.
    if (!heading.isConnected || Math.abs((pane?.scrollTop ?? scrollY) - top) > 1) return;
    const current = landingTop(heading, pane);
    if (Math.abs(current - top) > 1)
      (pane ?? window).scrollTo({ top: current, behavior: 'instant' });
  };
  function onScroll(e: Event) {
    if (e.target !== (root ?? document)) return;
    if (landing) {
      clearTimeout(settle);
      settle = window.setTimeout(finishLanding, 'onscrollend' in window ? 1000 : 150);
    } else if (!frame) frame = requestAnimationFrame(spy);
  }
  document.addEventListener('scroll', onScroll, { capture: true, passive: true, signal });
  document.addEventListener(
    'scrollend',
    (e) => {
      if (e.target === (root ?? document)) finishLanding();
    },
    { capture: true, signal },
  );

  function animatePanel(show: boolean) {
    open = show;
    nav.toggleAttribute('data-open', open);
    zoom?.stop();
    zoom = animate(spread, show ? 1 : 0, {
      ...(show
        ? reduced.matches
          ? { duration: spring.moderate.duration }
          : spring.moderate
        : spring.moderate.exit),
      onUpdate: (value) => {
        spread = value;
        paint();
      },
      onComplete: () => {
        if (!open) {
          list.style.maxHeight = '';
          list.style.overflowY = '';
          list.scrollTop = 0;
          list.classList.remove('scroll-fade');
          paint();
        } else hover.measure();
      },
    });
  }
  function close() {
    clearTimeout(delay);
    if (!open) return;
    hover.leave();
    animatePanel(false);
  }
  function openAt(index: number, y?: number) {
    if (!links.length) return;
    clearTimeout(delay);
    const rect = nav.getBoundingClientRect(),
      scale = drawnScale(nav) || 1;
    const bounds = root?.getBoundingClientRect();
    const top = (Math.max(bounds?.top ?? 0, 0) - rect.top) / scale + 8;
    const bottom = (Math.min(bounds?.bottom ?? innerHeight, innerHeight) - rect.top) / scale - 8;
    const line = (index + 0.5) * pitch - scroll();
    const full = links.length * (row + 2) + 6;
    const view = Math.max(row + 8, bottom - top);
    const cut = full > view;
    offset = cut ? top : clamp(line - center(index), top, bottom - full);
    list.style.maxHeight = cut ? view + 'px' : '';
    list.style.overflowY = cut ? 'auto' : '';
    list.classList.toggle('scroll-fade', cut);
    const reach = row / 2 + 4;
    list.scrollTop = cut
      ? clamp(center(index) - clamp(line - top, reach, view - reach), 0, full - view)
      : 0;
    const level = Number(
      nav.closest<HTMLElement>('[data-surface-level]')?.dataset.surfaceLevel ?? 1,
    );
    surface.className = SURFACE_BG[elevatedSurface(level, 2)] + ' shadow-surface-3';
    if (!open) animatePanel(true);
    paint();
    hover.measure();
    if (y !== undefined) {
      const under = Math.floor(((y - rect.top) / scale - offset + list.scrollTop - 4) / (row + 2));
      hover.highlight(under);
    }
  }
  const indexAt = (y: number) =>
    clamp(
      Math.floor(
        ((y - nav.getBoundingClientRect().top) / (drawnScale(nav) || 1) + scroll()) / pitch,
      ),
      0,
      links.length - 1,
    );
  const resize = new ResizeObserver(layout);
  let content: HTMLElement | null = null;
  function layout() {
    const first = document.getElementById(ids[0] ?? '');
    const next = scrollerOf(first);
    const parent = first?.parentElement ?? null;
    if (root !== next || parent !== content) {
      resize.disconnect();
      root = next;
      content = parent;
      if (root) resize.observe(root);
      if (content) resize.observe(content);
    }
    const compact = nav.dataset.size === 'compact';
    pitch = compact ? 8 : 10;
    row = compact ? 24 : 28;
    height = Math.min(
      links.length * pitch,
      Math.max((root?.clientHeight ?? innerHeight) - 48, 4 * pitch),
    );
    hidden = links.length * pitch - height;
    nav.style.height = height + 'px';
    nav.toggleAttribute('data-cut', hidden > 0);
    if (open) openAt(hover.active ?? Math.max(0, goal));
    paint();
    if (!frame) frame = requestAnimationFrame(spy);
  }
  function refresh() {
    links = Array.from(list.querySelectorAll<HTMLAnchorElement>('[data-toc-index]'));
    ids = links.map((link) => link.getAttribute('href')!.slice(1));
    bars = Array.from(list.querySelectorAll<HTMLElement>('[data-slot=table-of-contents-bar]'));
    reported = nav.dataset.activeId
      ? JSON.parse(nav.dataset.activeId)
      : active && ids.includes(active)
        ? active
        : (ids[0] ?? null);
    mark(reported);
    layout();
  }
  const observer = new MutationObserver(refresh);
  observer.observe(nav, {
    attributes: true,
    attributeFilter: ['data-active-id', 'data-track', 'data-size', 'data-side'],
  });
  observer.observe(list.querySelector('ul')!, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['href'],
  });
  window.addEventListener('resize', layout, { signal });
  refresh();

  // Effect UI also delivers enter/leave when the expanding panel puts a
  // descendant under the pointer. Only crossing the whole nav starts a timer.
  const crossesBoundary = (event: PointerEvent) =>
    event.pointerType === 'mouse' &&
    !(event.relatedTarget instanceof Node && nav.contains(event.relatedTarget));
  nav.addEventListener(
    'pointerenter',
    (event) => {
      if (!crossesBoundary(event)) return;
      inside = true;
      pointerY = event.clientY;
      clearTimeout(delay);
      if (!open && !hold) delay = window.setTimeout(() => openAt(indexAt(pointerY), pointerY), 100);
    },
    { signal },
  );
  nav.addEventListener(
    'pointermove',
    (event) => {
      pointerY = event.clientY;
    },
    { signal },
  );
  nav.addEventListener(
    'pointerleave',
    (event) => {
      if (!crossesBoundary(event)) return;
      inside = false;
      clearTimeout(delay);
      delay = window.setTimeout(() => {
        const focused = document.activeElement;
        if (!focused || !nav.contains(focused) || !isFocusVisible(focused)) close();
      }, 150);
    },
    { signal },
  );
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!hold) return;
      const rect = nav.getBoundingClientRect(),
        reach = 8 * drawnScale(nav);
      if (
        e.clientX < rect.left - reach ||
        e.clientX > rect.right + reach ||
        e.clientY < rect.top - reach ||
        e.clientY > rect.bottom + reach
      )
        hold = false;
    },
    { signal, passive: true },
  );
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!nav.contains(e.target as Node)) close();
    },
    { capture: true, signal },
  );
  const targetLink = (e: Event) =>
    e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('[data-toc-index]') : null;
  nav.addEventListener(
    'click',
    (event) => {
      const link = targetLink(event);
      if (!link) {
        if (!open) {
          hold = false;
          openAt(indexAt(event.clientY), event.clientY);
        }
        return;
      }
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const id = link.getAttribute('href')!.slice(1);
      const heading = document.getElementById(id);
      if (!heading) return;
      event.preventDefault();
      const pane = scrollerOf(heading);
      const behavior = reduced.matches ? 'instant' : 'smooth';
      cancelLanding();
      const top = landingTop(heading, pane);
      landing = { heading, pane, top };
      settle = window.setTimeout(finishLanding, 150);
      (pane ?? window).scrollTo({ top, behavior });
      if (!pane) history.replaceState(history.state, '', '#' + id);
      select(id);
      hold = true;
      close();
      if (!event.detail) focusHeading(heading);
    },
    { signal },
  );
  function tooltip(event: Event) {
    const link = targetLink(event);
    const text = link?.querySelector<HTMLElement>('[data-slot=table-of-contents-text]');
    if (link && text) {
      if (open && text.scrollWidth > text.clientWidth + 0.5) link.title = text.textContent ?? '';
      else link.removeAttribute('title');
    }
  }
  nav.addEventListener('pointerover', tooltip, { signal });
  nav.addEventListener(
    'focusin',
    (e) => {
      const link = targetLink(e);
      if (!link || (!open && !isFocusVisible(link))) return;
      const index = links.indexOf(link);
      if (!open) openAt(index);
      hover.highlight(index);
      tooltip(e);
    },
    { signal },
  );
  nav.addEventListener(
    'focusout',
    (e) => {
      if (!inside && !nav.contains(e.relatedTarget as Node | null)) close();
    },
    { signal },
  );
  nav.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && open) {
        e.stopPropagation();
        close();
        return;
      }
      const index = links.indexOf(document.activeElement as HTMLAnchorElement);
      if (index < 0 || !['Home', 'End', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const next =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? links.length - 1
            : clamp(index + (e.key === 'ArrowDown' ? 1 : -1), 0, links.length - 1);
      links[next]?.focus();
    },
    { signal },
  );
  return () => {
    lifetime.abort();
    observer.disconnect();
    resize.disconnect();
    hover.dispose();
    clearTimeout(delay);
    cancelLanding();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(trailFrame);
    zoom?.stop();
    travel?.stop();
  };
}
