export const launcherIconClass =
  'shrink-0 transition-[color,stroke-width] duration-80 text-muted-foreground [[data-sidebar=menu-button]:is([aria-current=page],[data-fluid-hover-active])>&]:text-foreground [[data-sidebar=menu-button]:is([aria-current=page],[data-fluid-hover-active])>&]:stroke-2 [&_:is(path,line,polyline,polygon,circle,rect,ellipse)]:stroke-[inherit]';

export const launcherBadgeClass =
  'pointer-events-none absolute right-2 z-10 flex h-5 min-w-5 items-center justify-center tabular-nums top-[calc((var(--row-h,32px)_-_20px)/2)] transition-[color,font-variation-settings] duration-80 text-muted-foreground mt-px gap-0.5 px-0 font-mono text-site-micro leading-none [@media(hover:none)]:hidden';

export interface SearchLauncherOptions {
  readonly compact: boolean;
  readonly icons?: string;
  readonly className: string;
  readonly style: Readonly<Record<string, string>>;
  readonly shortcut: readonly string[];
}
