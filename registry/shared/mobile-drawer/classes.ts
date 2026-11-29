import { surfaceClasses } from '../surface-classes';

export const exitDurationMs = 120;

export const overlayClass = 'fixed inset-0 bg-black/40 dark:bg-black/80 z-[var(--z-overlay,40)]';

export const panelClass = (substrate: number) =>
  `fixed top-0 left-0 bottom-0 w-64 ${surfaceClasses(substrate + 2, 3)} z-[var(--z-modal,50)] overflow-y-auto p-4 outline-none`;

export interface DrawerOptions {
  readonly open: boolean;
  /** Keep the view mounted while the owner waits for the 120ms exit. */
  readonly closing?: boolean;
  readonly triggerId?: string;
  readonly label?: string;
  readonly substrate?: number;
  readonly className?: string;
  readonly scrimClassName?: string;
}
