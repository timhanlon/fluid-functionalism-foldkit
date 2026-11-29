import { Schema } from 'effect';
import type { IconName } from '../icons/data';

export const Section = Schema.Literals([
  'general',
  'notifications',
  'appearance',
  'security',
  'members',
]);
export type Section = typeof Section.Type;
export const sections: readonly {
  value: Section;
  label: string;
  icon: IconName;
  description: string;
}[] = [
  {
    value: 'general',
    label: 'General',
    icon: 'settings',
    description: 'Workspace name, language, and region.',
  },
  {
    value: 'notifications',
    label: 'Notifications',
    icon: 'bell',
    description: 'What reaches your inbox and when.',
  },
  {
    value: 'appearance',
    label: 'Appearance',
    icon: 'palette',
    description: 'Theme and density for this device.',
  },
  {
    value: 'security',
    label: 'Security',
    icon: 'shield',
    description: 'Sign-in protection and active sessions.',
  },
  {
    value: 'members',
    label: 'Members',
    icon: 'users',
    description: 'Who can access this workspace.',
  },
];
