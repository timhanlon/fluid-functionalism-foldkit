import type { IconName } from '../icons/data';

export interface NavItem {
  readonly label: string;
  readonly icon: IconName;
  readonly href: string;
  readonly badge?: string;
}

export interface NavSection {
  readonly label: string;
  readonly items: readonly NavItem[];
}

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    label: 'Platform',
    items: [
      { label: 'Home', icon: 'star', href: '/' },
      { label: 'Inbox', icon: 'mail', href: '/inbox', badge: '12' },
      { label: 'Calendar', icon: 'clock', href: '/calendar' },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { label: 'Notifications', icon: 'bell', href: '/notifications', badge: '3' },
      { label: 'Members', icon: 'users', href: '/members' },
      { label: 'Settings', icon: 'settings', href: '/settings' },
    ],
  },
];
