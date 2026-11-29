import { cn } from '../../../src/lib/utils';
import { shapeClass } from '../shape';
import { weightClass } from '../icons/classes';
import { body } from '../sidebar/classes';
type Look = { size?: 'compact' | 'default'; radius?: string };
export const group = (className?: string) => cn('min-w-0 p-2', className);
export const groupLabel =
  'flex h-7 items-center px-2 text-[length:var(--fs-caption,12px)] leading-[var(--lh-caption,16px)] text-muted-foreground';
export const menu = 'relative isolate flex w-full min-w-0 flex-col gap-0.5 select-none';
export const button = (p: Look) =>
  cn(
    'group/menu-button relative z-10 flex w-full cursor-pointer select-none items-center gap-2 px-2 text-left outline-none disabled:opacity-50 disabled:pointer-events-none aria-disabled:opacity-50 aria-disabled:pointer-events-none text-muted-foreground aria-[current=page]:text-foreground data-[fluid-hover-active]:text-foreground focus-visible:text-foreground',
    p.size === 'compact' ? 'h-7' : 'h-8',
    body(p.size === 'compact'),
    shapeClass(p.radius),
    weightClass.sidebarButton,
  );
export const icon = (p: Look) =>
  cn(
    'flex shrink-0 [&_svg]:size-full [&_svg]:stroke-[1.5] [&_svg]:transition-[stroke-width] [&_svg]:duration-80 group-aria-[current=page]/menu-button:[&_svg]:stroke-2 group-data-[fluid-hover-active]/menu-button:[&_svg]:stroke-2 group-focus-visible/menu-button:[&_svg]:stroke-2',
    p.size === 'compact' ? 'size-3.5' : 'size-4',
  );
export const label =
  'truncate group-aria-[current=page]/menu-button:[font-variation-settings:"wght"_550,"opsz"_18]';
