import { cn } from '../../../src/lib/utils';
import { shapeClass } from '../shape';
export const panel = (props: { surface?: string; radius?: string; className?: string }) =>
  cn(
    'group/picker flex flex-col gap-2 p-3',
    props.surface ?? 'bg-surface-3 shadow-surface-1',
    shapeClass(props.radius, 'rounded-xl', 'rounded-3xl'),
    props.className,
  );
const shape =
  'rounded-lg group-data-[radius=pill]/picker:rounded-[20px] group-data-[radius=sharp]/picker:rounded-[1px]';
const height = 'h-9 group-data-[size=compact]/picker:h-7';
const text =
  'text-[length:var(--fs-body,13px)] leading-[var(--lh-body,20px)] group-data-[size=compact]/picker:text-[length:var(--fs-body-compact,12px)] group-data-[size=compact]/picker:leading-[var(--lh-body-compact,18px)]';
const gap = 'gap-2 group-data-[size=compact]/picker:gap-1';
const px = 'px-3 group-data-[size=compact]/picker:px-2.5';
const focus = 'focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]';
const weight = "[font-variation-settings:'wght'_400,'opsz'_14]";
export const square =
  'relative w-full select-none touch-none cursor-none outline-none h-[156px] group-data-[radius=pill]/picker:rounded-xl focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]';
export const plane = 'absolute inset-0 overflow-hidden rounded-[inherit]';
const pointer =
  'absolute pointer-events-none size-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full group-data-[radius=sharp]/picker:rounded-none';
export const thumb = cn(pointer, 'border border-white shadow-[0_0_0_1px_black]');
export const ghost = cn(
  pointer,
  'hidden data-shown:block border-2 border-white/55 shadow-[0_0_0_1px_rgba(0,0,0,0.2)]',
);
export const rails = 'flex flex-col [&>*]:mb-0 [&>*:not(:first-child)]:-mt-px';
export const inputs =
  'grid grid-cols-2 gap-2 data-[columns=4]:grid-cols-4 data-[columns=4]:gap-1 [&>[data-dropdown]]:min-w-0';
export const cell = 'min-w-0';
export const format = cn(
  'group/format flex w-full items-center justify-between bg-transparent hover:bg-hover hover:text-foreground transition-colors duration-80 outline-none cursor-pointer',
  focus,
  gap,
  height,
  px,
  text,
  weight,
  'text-muted-foreground active:bg-active data-[cp-format-open=true]:bg-active data-[cp-format-open=true]:text-foreground',
  shape,
);
export const eyedropper = cn(
  'flex w-full items-center justify-center text-muted-foreground bg-transparent hover:bg-hover hover:text-foreground active:bg-active transition-colors duration-80 outline-none cursor-pointer',
  focus,
  height,
  px,
  shape,
);
export const chevron =
  'inline-flex shrink-0 text-muted-foreground transition-transform duration-150 group-data-[cp-format-open=true]/format:rotate-180 [&_svg]:size-3.5 [&_svg]:[stroke-width:1.5]';
export const glyph =
  'inline-flex shrink-0 [&_svg]:size-4 group-data-[size=compact]/picker:[&_svg]:size-3.5 [&_svg]:[stroke-width:1.5]';
export const field = cn(
  'group/field flex min-w-0 items-center px-2 pointer-coarse:px-1 bg-transparent hover:bg-hover active:bg-active transition-colors duration-80 focus-within:ring-1 focus-within:ring-[color:var(--focus-ring,#6B97FF)] select-none data-scrub:px-0',
  height,
  shape,
);
export const scrub =
  'flex min-w-0 flex-1 h-full items-center cursor-ew-resize px-2 pointer-coarse:px-1 group-data-editing/field:cursor-text';
export const prefix =
  'text-muted-foreground mr-1 select-none text-[length:var(--fs-caption,12px)] leading-[var(--lh-caption,16px)] group-data-[size=compact]/picker:text-[length:var(--fs-caption-compact,11px)] group-data-[size=compact]/picker:leading-[var(--lh-caption-compact,14px)]';
export const input = cn(
  'flex-1 min-w-0 bg-transparent text-foreground outline-none tabular-nums group-data-scrub/field:text-center group-[[data-scrub]:not([data-editing])]/field:pointer-events-none pointer-coarse:text-[16px]',
  text,
  weight,
);
export const cursor =
  'fixed top-0 left-0 z-[2147483647] pointer-events-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]';
export const swatches =
  'group/swatches relative -m-1 flex flex-wrap [&>[data-slot=fluid-hover-highlight]]:bg-transparent [&>[data-slot=fluid-hover-highlight]]:before:absolute [&>[data-slot=fluid-hover-highlight]]:before:inset-[3px] [&>[data-slot=fluid-hover-highlight]]:before:bg-hover [&>[data-slot=fluid-hover-highlight]]:before:rounded-[9px] [&>[data-slot=fluid-hover-highlight]]:before:shadow-[0_0_0_1px_var(--hover)] group-data-[radius=pill]/picker:[&>[data-slot=fluid-hover-highlight]]:before:rounded-full group-data-[radius=sharp]/picker:[&>[data-slot=fluid-hover-highlight]]:before:rounded-none [&[data-pressed]:not([data-over-selected])>[data-slot=fluid-hover-highlight]]:before:bg-active';
export const swatch = cn(
  'group/swatch relative z-10 shrink-0 cursor-pointer p-1 outline-none rounded-xl group-data-[radius=pill]/picker:rounded-3xl group-data-[radius=sharp]/picker:rounded-[1px]',
  focus,
);
export const band =
  'absolute bg-foreground transition-[opacity,inset,border-radius] duration-80 inset-0.5 rounded-[10px] group-data-[radius=pill]/picker:rounded-full group-data-[radius=sharp]/picker:rounded-none opacity-0 group-aria-pressed/swatch:opacity-100 group-aria-pressed/swatch:in-[button:hover]:opacity-80 group-data-pressed/swatches:in-[button:hover]:inset-[3px]';
export const chip = cn(
  'relative block size-7 overflow-hidden shadow-[inset_0_0_0_1px_rgba(127,127,127,0.25)]',
  shape,
);
export const chipColor = 'absolute inset-0';
export const tile =
  'inline-block relative shrink-0 overflow-hidden rounded-lg data-[radius=pill]:rounded-[20px] data-[radius=sharp]:rounded-[1px] shadow-[inset_0_0_0_1px_rgba(127,127,127,0.25)]';
export const colorSwatch = cn(
  tile,
  'cursor-pointer outline-none transition-shadow duration-100 hover:shadow-[inset_0_0_0_1px_rgba(127,127,127,0.25),0_0_0_2px_var(--background),0_0_0_4px_rgba(127,127,127,0.4)] data-selected:shadow-[inset_0_0_0_1px_rgba(127,127,127,0.25),0_0_0_2px_var(--background),0_0_0_4px_var(--fluid-accent,#6b97ff)]',
);
export const popoverRoot = 'group/picker inline-flex';
export const triggerField = (className?: string) =>
  cn(
    'relative inline-flex items-center border border-border bg-transparent p-0.5',
    height,
    shape,
    className,
  );
const inner =
  'rounded-[5px] group-data-[radius=pill]/picker:rounded-[17px] group-data-[radius=sharp]/picker:rounded-none';
export const segmentOpen = cn(
  'relative z-[1] flex h-full items-center outline-none cursor-pointer',
  focus,
  gap,
  'px-1.5 group-data-[size=compact]/picker:px-1',
  inner,
);
export const segmentRemove = cn(
  'relative z-[1] inline-flex h-full shrink-0 cursor-pointer items-center justify-center text-muted-foreground outline-none hover:text-foreground',
  focus,
  'w-7 group-data-[size=compact]/picker:w-6 [&_svg]:size-3.5',
  inner,
);
export const trigger = (className?: string) =>
  cn(
    'flex items-center border border-border bg-transparent hover:bg-hover data-[popup-open]:bg-active transition-colors duration-80 outline-none cursor-pointer',
    focus,
    gap,
    height,
    'px-2 group-data-[size=compact]/picker:px-1.5',
    shape,
    className,
  );
export const triggerLabel = cn('text-muted-foreground px-1 select-none', text, weight);
export const triggerValue = cn('text-foreground tabular-nums', text, weight);
export const popover =
  'min-w-0 max-h-none! overflow-visible! rounded-none bg-transparent shadow-none origin-top-left data-[placement^=top]:origin-bottom-left [&:not([data-transition]):not([data-closed])]:transform-none';

export const formatMenu =
  'w-auto [&_[role=menuitemradio]+[role=menuitemradio]]:mt-0.5 [&_[data-popup-row]]:px-3 data-[size=compact]:[&_[data-popup-row]]:px-2.5';

export const removeGlyph = 'inline-flex shrink-0 [&_svg]:size-3.5 [&_svg]:[stroke-width:1.5]';
