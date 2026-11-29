import { cn } from '../../../src/lib/utils';

export const skeletonClass = (className?: string) =>
  cn('bg-accent animate-pulse rounded-md', className);
export const skeletonSlot = 'skeleton';
