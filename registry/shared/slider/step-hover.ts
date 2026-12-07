import { animate, type AnimationPlaybackControls } from 'motion';
import { spring } from '../motion';
import * as tip from '../tooltip/classes';
import { cn } from '../../../src/lib/utils';

/** Fluid Functionalism @ 0a430b9, registry/base/slider.tsx STEP_GLIDE_MIN_GAP.
 * Steps closer than this on average, in px, keep the bubble that follows the
 * pointer: a glide between them would trail a moving pointer. */
export const STEP_GLIDE_MIN_GAP = 16;

export interface GlideTrack {
  readonly compact: boolean;
  /** The track's width in px (the compact engine's usable travel is 20px
   * less, inside the knob's inset). */
  readonly width: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** Uneven steps (compact engine only); empty for an even step. */
  readonly steps: readonly number[];
}

/** Whether the hover value glides from step to step: the average distance
 * between steps is at least STEP_GLIDE_MIN_GAP. An average, so a list with
 * one close pair still glides; only a track dense overall keeps the bubble
 * that follows the pointer. */
export function glides({ compact, width, min, max, step, steps }: GlideTrack): boolean {
  if (compact) {
    const gaps = steps.length ? steps.length - 1 : step > 0 ? (max - min) / step : 0;
    return gaps > 0 && Math.max(0, width - 20) / gaps >= STEP_GLIDE_MIN_GAP;
  }
  return max !== min && (step / (max - min)) * width >= STEP_GLIDE_MIN_GAP;
}

/** Where a gliding bubble sits: above its anchor, or flipped below it when
 * there is no room above. The anchor is a zero-width line at the step's
 * center, as tall as the track less `inset` at each end (negative: past
 * them), so a flipped bubble clears the track instead of covering it. */
export function placeStepBubble(
  anchor: { readonly x: number; readonly top: number; readonly bottom: number },
  bubble: { readonly width: number; readonly height: number },
  viewport: { readonly width: number; readonly height: number },
): { readonly left: number; readonly top: number; readonly side: 'top' | 'bottom' } {
  const fitsAbove = anchor.top - bubble.height >= 0;
  const fitsBelow = anchor.bottom + bubble.height <= viewport.height;
  const side = fitsAbove || !fitsBelow ? 'top' : 'bottom';
  const left = Math.max(0, Math.min(viewport.width - bubble.width, anchor.x - bubble.width / 2));
  return { left, top: side === 'top' ? anchor.top - bubble.height : anchor.bottom, side };
}

interface Shown {
  readonly value: string;
  readonly x: number;
}

/** The hover value over a track whose steps are far enough apart to jump
 * between: a grouped tooltip that glides from step to step, changing width
 * and label instead of jumping (upstream's StepHoverValue). The bubble lives
 * in the `[data-slot=slider-step-tooltip]` host the view leaves empty, in
 * the top layer like the port's other tooltips. Returns its controller. */
export function mountStepHover(root: HTMLElement) {
  const host = root.querySelector<HTMLElement>('[data-slot=slider-step-tooltip]');
  const track = root.querySelector<HTMLElement>('[data-slot=slider-track]');
  if (!host || !track) return { target: () => {}, sync: () => {}, dispose: () => {} };
  const doc = root.ownerDocument;
  const panel = doc.createElement('div');
  panel.dataset.slot = 'tooltip';
  panel.setAttribute('aria-hidden', 'true');
  const topLayer = typeof panel.showPopover === 'function';
  if (topLayer) panel.setAttribute('popover', 'manual');
  panel.className = tip.panel();
  Object.assign(panel.style, { position: 'fixed', inset: 'auto', left: '0px', top: '0px' });
  const box = doc.createElement('div');
  box.className = 'relative';
  box.dataset.slot = 'tooltip-group-box';
  const shape = doc.createElement('div');
  shape.dataset.slot = 'tooltip-shape';
  const label = doc.createElement('div');
  label.dataset.slot = 'tooltip-label';
  label.className = cn(tip.groupLabel, 'tabular-nums whitespace-nowrap');
  label.style.fontVariationSettings = tip.normal;
  box.append(shape, label);
  panel.append(box);
  host.append(panel);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const xByValue = new Map<string, number>();
  let shown: Shown | null = null,
    open = false,
    visible = false,
    side: 'top' | 'bottom' = 'top',
    hold: ReturnType<typeof setTimeout> | undefined,
    previous: HTMLElement | undefined,
    motions: AnimationPlaybackControls[] = [],
    run = 0;
  const value = {
    opacity: 0,
    slide: 0,
    left: 0,
    right: 0,
    rideX: 0,
    rideY: 0,
    label: 1,
    previous: 0,
  };
  const paint = () => {
    box.style.opacity = String(value.opacity);
    box.style.transform = `translateY(${value.slide}px)`;
    shape.style.inset = `0px ${value.right}px 0px ${value.left}px`;
    label.style.opacity = String(value.label);
    label.style.transform = `translate(${value.rideX}px, ${value.rideY}px)`;
    if (previous) {
      previous.style.opacity = String(value.previous);
      previous.style.transform = `translate(${value.rideX}px, ${value.rideY}px)`;
    }
  };
  const settle = () => {
    run++;
    clearTimeout(hold);
    hold = undefined;
    motions.forEach((motion) => motion.stop());
    motions = [];
  };
  const play = (
    key: keyof typeof value,
    to: number,
    transition: { type?: 'spring'; duration: number; bounce?: number },
    done?: () => void,
  ) => {
    const generation = run;
    const motion = animate(value[key], to, {
      ...transition,
      onUpdate: (next) => {
        if (generation !== run) return;
        value[key] = next;
        paint();
      },
    });
    motions.push(motion);
    if (done)
      motion.finished.then(() => {
        if (generation === run) done();
      });
  };
  const show = () => {
    if (topLayer && !panel.matches(':popover-open')) panel.showPopover();
    panel.hidden = false;
  };
  const hide = () => {
    if (topLayer && panel.matches(':popover-open')) panel.hidePopover();
    panel.hidden = true;
    previous?.remove();
    previous = undefined;
    visible = false;
  };
  /** Places the bubble at its step; returns the side it landed on. */
  const place = (step: Shown) => {
    const radius = root.dataset.radius as 'rounded' | 'pill' | 'sharp' | undefined;
    shape.className = tip.shape(radius);
    // The track's own scale: client rects are screen pixels.
    const bounds = track.getBoundingClientRect();
    const scale = bounds.width / track.offsetWidth || 1;
    // Upstream's anchor stops 4px inside the compact engine's 36px row and
    // 6px outside the default engine's 32px row.
    const inset = (root.dataset.engine === 'compact' ? 4 : -6) * scale;
    const spot = placeStepBubble(
      {
        x: bounds.left + (track.clientLeft + step.x) * scale,
        top: bounds.top + inset,
        bottom: bounds.bottom - inset,
      },
      { width: box.offsetWidth * scale, height: box.offsetHeight * scale },
      { width: doc.documentElement.clientWidth, height: innerHeight },
    );
    panel.style.left = `${spot.left}px`;
    panel.style.top = `${spot.top}px`;
    panel.dataset.side = spot.side;
    return spot.side;
  };
  const enter = (step: Shown) => {
    previous?.remove();
    previous = undefined;
    label.textContent = step.value;
    show();
    side = place(step);
    for (const key of ['left', 'right', 'rideX', 'rideY'] as const) value[key] = 0;
    value.label = 1;
    value.previous = 0;
    value.opacity = 0;
    value.slide = reduce.matches ? 0 : side === 'top' ? 4 : -4;
    paint();
    play('slide', 0, spring.fast);
    play('opacity', 1, spring.fast);
    visible = true;
  };
  // Start as the bubble it replaces, then spring to its own box: insets move
  // the shape (a scale would bend its corners), the labels ride its center
  // and crossfade.
  const glide = (step: Shown) => {
    const a = shape.getBoundingClientRect();
    const clone = label.cloneNode(true) as HTMLElement;
    clone.className = cn(tip.previous, 'tabular-nums');
    clone.dataset.slot = 'tooltip-previous';
    previous?.remove();
    previous = clone;
    label.textContent = step.value;
    // Reset the shape to measure the new box.
    value.left = value.right = 0;
    paint();
    const landed = place(step);
    if (landed !== side) {
      side = landed;
      enter(step);
      return;
    }
    box.append(clone);
    const b = box.getBoundingClientRect(),
      scale = b.width / box.offsetWidth || 1;
    const offsets = {
      left: (a.left - b.left) / scale,
      right: (b.right - a.right) / scale,
      rideX: (a.left + a.right - b.left - b.right) / 2 / scale,
      rideY: (a.top + a.bottom - b.top - b.bottom) / 2 / scale,
    };
    for (const key of ['left', 'right', 'rideX', 'rideY'] as const) {
      value[key] = reduce.matches ? 0 : offsets[key];
      if (!reduce.matches) play(key, 0, spring.fast);
    }
    value.slide = 0;
    value.opacity = 1;
    value.label = 0;
    value.previous = 1;
    paint();
    play('label', 1, spring.fast);
    play('previous', 0, spring.fast.exit, () => {
      previous?.remove();
      previous = undefined;
    });
  };
  const exit = () => play('opacity', 0, spring.fast.exit, hide);
  /** Reads the rendered hover value (formatted by the view) and whether the
   * view shows it, and opens, glides or closes the bubble to match. */
  const sync = () => {
    const bubble = root.querySelector<HTMLElement>(
      '[data-slot=slider-hover-tooltip] [data-slot=slider-tooltip-bubble]',
    );
    const x = bubble ? xByValue.get(bubble.dataset.hoverValue ?? '') : undefined;
    const nextOpen =
      root.dataset.hoverGlide === 'true' &&
      root.dataset.hoverTooltip === 'true' &&
      !root.hasAttribute('data-dragging') &&
      x !== undefined;
    const next = nextOpen && bubble ? { value: bubble.textContent ?? '', x: x! } : null;
    if (next) {
      const same = shown && open && next.value === shown.value && next.x === shown.x;
      if (same) return;
      settle();
      if (visible && shown && next.value === shown.value && next.x === shown.x) {
        // Reopened during its own hold: it never left.
        play('opacity', 1, spring.fast);
      } else if (visible && shown) glide(next);
      else enter(next);
      shown = next;
      open = true;
      return;
    }
    if (!open) return;
    open = false;
    settle();
    // A grouped bubble stays up a moment, so the pointer can cross a gap.
    hold = setTimeout(exit, 150);
  };
  const observer = new MutationObserver(sync);
  // The root's state, and the rendered value, which the view formats.
  observer.observe(root, {
    attributes: true,
    attributeFilter: [
      'data-hover-tooltip',
      'data-hover-glide',
      'data-dragging',
      'data-hover-value',
    ],
    subtree: true,
    characterData: true,
    childList: true,
  });
  hide();
  return {
    /** The hovered step's value and its center on the track, in px. */
    target: (raw: number, x: number) => {
      xByValue.set(String(raw), x);
      sync();
    },
    sync,
    dispose: () => {
      settle();
      observer.disconnect();
      hide();
      panel.remove();
    },
  };
}
