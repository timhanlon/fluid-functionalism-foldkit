export const dialog = 'flex h-[min(640px,calc(100dvh-4rem))] overflow-hidden p-0';
export const shell = 'flex w-full h-full min-h-0 rounded-[inherit]';
export const sidebar =
  'hidden h-full sm:flex bg-[rgb(var(--overlay)/0.03)] w-52 shrink-0 rounded-es-[inherit] [&>[data-sidebar=sidebar]]:rounded-es-[inherit] [&>[data-sidebar=sidebar]>[data-slot=scroll-area]]:rounded-es-[inherit]';
export const sidebarHeading =
  'px-4 pt-5 pb-2 [&>h2]:text-foreground [&>h2]:text-[length:var(--fs-title,16px)] [&>h2]:leading-[var(--lh-title,22px)] [[data-size=compact]_&>h2]:text-[length:var(--fs-title-compact,15px)] [[data-size=compact]_&>h2]:leading-[var(--lh-title-compact,20px)]';
export const main = 'flex min-w-0 flex-1 flex-col min-h-0';
export const panelHeading = 'flex shrink-0 flex-col gap-1 px-6 pt-5 pb-4 pr-12';
export const desktopTitle =
  'hidden text-[length:var(--fs-title,16px)] leading-[var(--lh-title,22px)] text-foreground sm:block';
export const desktopDescription =
  'hidden text-[length:var(--fs-body,13px)] leading-[var(--lh-body,20px)] text-muted-foreground sm:block';
export const mobile =
  'sm:hidden [&>h2]:mb-3 [&>h2]:text-[length:var(--fs-title,16px)] [&>h2]:leading-[var(--lh-title,22px)] [&>h2]:text-foreground';
export const scroll = 'min-h-0 flex-1';
export const panel = 'flex flex-col gap-6 px-6 pb-6';
export const general = 'flex flex-col gap-6';
export const row =
  'flex items-center justify-between gap-6 border-b border-border/60 py-4 last:border-b-0';
export const rowCopy =
  'flex min-w-0 flex-col gap-0.5 text-[length:var(--fs-body,13px)] leading-[var(--lh-body,20px)] text-foreground';
export const caption =
  'text-[length:var(--fs-caption,12px)] leading-[var(--lh-caption,16px)] text-muted-foreground';
export const control = 'shrink-0';
export const switchLabel = '[&_[data-slot=switch-label]]:sr-only';
export const invite = 'pt-4';
