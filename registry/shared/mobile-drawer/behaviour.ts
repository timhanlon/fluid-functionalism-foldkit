import { animate } from 'motion';
import { exitDurationMs } from './classes';

/** The drawer slides in and traps Tab; `data-closing` slides it out. */
export function mountMobileDrawer(
  element: HTMLElement,
  triggerId: string,
  requestClose: () => void,
): () => void {
  // A renderer that makes the page inert before this mount runs has
  // already dropped focus from the trigger that opened the drawer.
  const previous = document.getElementById(triggerId) ?? document.activeElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const enterDuration = reduced ? 0 : 0.16;
  const exitDuration = reduced ? 0 : exitDurationMs / 1000;
  let travel = animate(
    element,
    { x: ['-100%', '0%'] },
    { type: 'spring', duration: enterDuration, bounce: 0 },
  );
  const overlay = element.parentElement;
  const ground = overlay ? getComputedStyle(overlay).backgroundColor : '#0006';
  let scrim = overlay
    ? animate(overlay, { backgroundColor: ['rgba(0,0,0,0)', ground] }, { duration: enterDuration })
    : undefined;
  const observer = new MutationObserver(() => {
    const closing = element.dataset.closing === 'true';
    travel.stop();
    travel = animate(element, { x: closing ? '-100%' : '0%' }, { duration: exitDuration });
    scrim?.stop();
    if (overlay)
      scrim = animate(
        overlay,
        { backgroundColor: closing ? 'rgba(0,0,0,0)' : ground },
        { duration: exitDuration },
      );
  });
  observer.observe(element, { attributes: true, attributeFilter: ['data-closing'] });
  element.focus();
  const trap = (e: Event) => {
    if (!(e instanceof KeyboardEvent) || e.defaultPrevented) return;
    if (
      e.key === 'Escape' &&
      e.target instanceof Element &&
      e.target.closest('[role=dialog]') === element
    ) {
      e.preventDefault();
      if (element.dataset.closing !== 'true') requestClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [
      ...element.querySelectorAll<HTMLElement>(
        'button,input,a[href],select,textarea,summary,[contenteditable=true],[tabindex]',
      ),
    ].filter(
      (item) =>
        item.tabIndex >= 0 &&
        !item.matches(':disabled') &&
        !item.closest('[inert]') &&
        item.checkVisibility({ visibilityProperty: true }),
    );
    if (items.length === 0) {
      e.preventDefault();
      return;
    }
    const first = items[0],
      last = items.at(-1);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === element)) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };
  const click = (event: MouseEvent) => {
    if (event.target !== overlay) return;
    event.stopPropagation();
    if (element.dataset.closing !== 'true') requestClose();
  };
  overlay?.addEventListener('click', click);
  element.addEventListener('keydown', trap);
  const overflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  return () => {
    document.body.style.overflow = overflow;
    overlay?.removeEventListener('click', click);
    travel.stop();
    scrim?.stop();
    observer.disconnect();
    element.removeEventListener('keydown', trap);
    if (!(previous instanceof HTMLElement)) return;
    previous.focus();
    // The page may still be inert while this cleanup runs: try again once
    // it isn't.
    if (document.activeElement !== previous)
      requestAnimationFrame(() => {
        if (previous.isConnected && document.activeElement === document.body) previous.focus();
      });
  };
}
