import { UiSchema, type View } from '@effect/ui';
import type { Scope } from 'effect';
import { Html } from '@effect/ui/html';
import { Schema } from 'effect';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { Icon } from '../icons';
import type { IconName } from '../../shared/icons/data';
import { InputField } from '../input-field';
import { InputGroup } from '../input-group';
import { ScrollArea } from '../scroll-area';
import { Select, type SelectItem } from '../select';
import {
  SidebarContent,
  SidebarGroup,
  SidebarMenu,
  SidebarPanel,
  SidebarProvider,
  SidebarWrapper,
} from '../sidebar';
import { Switch } from '../switch';
import { sections } from '../../shared/settings-dialog/sections';
import * as styles from '../../shared/settings-dialog/classes';

export { sections };

const Section = Schema.Literals(['general', 'notifications', 'appearance', 'security', 'members']);
type Section = typeof Section.Type;

export const SettingsDialogProps = Schema.Struct({
  id: Schema.String,
  /** Controlled: whether the dialog is open. */
  open: Schema.optional(Schema.Boolean),
  defaultOpen: Schema.optional(Schema.Boolean),
  defaultSection: Schema.optional(Section),
  size: Schema.optional(Schema.Literals(['default', 'compact'])),
  radius: Schema.optional(Schema.Literals(['rounded', 'pill', 'sharp'])),
  icons: Schema.optional(Schema.String),
  hideTrigger: Schema.optional(Schema.Boolean),
});
const SettingsDialogMessage = UiSchema.TaggedEnum({
  ClickedTrigger: {},
  RequestedCloseDialog: {},
  PickedSection: { value: Schema.String },
  PickedSetting: { key: Schema.String, value: Schema.String },
  UpdatedName: { value: Schema.String },
  ToggledSetting: { key: Schema.String, checked: Schema.Boolean },
});
export const SettingsDialogEvents = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
});

/** Upstream's settings dialog: a sidebar of sections beside the section's
 * rows (a picker of sections on mobile), each row a switch, a select or a
 * button. Its values are a demo's: they reset when the section or the
 * dialog's open state changes. */
export const SettingsDialog = Html.component({
  name: 'SettingsDialog',
  props: SettingsDialogProps,
  model: Schema.Struct({
    open: Schema.Boolean,
    section: Section,
    values: Schema.Record(Schema.String, Schema.String),
    toggles: Schema.Record(Schema.String, Schema.Boolean),
  }),
  message: SettingsDialogMessage,
  events: SettingsDialogEvents,
}).make({
  init: ({ props }) => ({
    open: props.defaultOpen ?? false,
    section: props.defaultSection ?? 'general',
    values: {},
    toggles: {},
  }),
  update: ($, message) => {
    const choose = (value: string) =>
      Schema.is(Section)(value) && value !== $.model.section
        ? $.evolve({ section: value, values: {}, toggles: {} })
        : $.model;
    return SettingsDialogMessage.match(message, {
      // Opening starts the demo afresh.
      ClickedTrigger: () =>
        $.evolve({ open: true, values: {}, toggles: {} }).emit(
          SettingsDialogEvents.RequestedOpen(),
        ),
      RequestedCloseDialog: () =>
        $.evolve({ open: false }).emit(SettingsDialogEvents.RequestedClose()),
      PickedSection: ({ value }) => choose(value),
      PickedSetting: ({ key, value }) =>
        key === 'section'
          ? choose(value)
          : $.evolve({ values: (values) => ({ ...values, [key]: value }) }),
      UpdatedName: ({ value }) => $.evolve({ values: (values) => ({ ...values, name: value }) }),
      ToggledSetting: ({ key, checked }) =>
        $.evolve({ toggles: (toggles) => ({ ...toggles, [key]: checked }) }),
    });
  },
  view: (h, model) => {
    const props = h.props;
    type Msg = typeof SettingsDialogMessage.Type;
    const M = SettingsDialogMessage;
    const size = props.size ?? 'default',
      radius = props.radius ?? 'rounded';
    const look = { size, radius, icons: props.icons };
    const current = sections.find((section) => section.value === model.section)!;
    const picker = (
      key: string,
      label: string,
      initial: string,
      items: readonly (SelectItem & { readonly icon?: IconName })[],
      variant: 'bordered' | 'borderless' = 'bordered',
    ) =>
      Select(h, {
        key: `select-${key}`,
        props: {
          label,
          items: items.map(({ value, label }) => ({ value, label })),
          size,
          radius,
          variant,
          value: key === 'section' ? model.section : (model.values[key] ?? initial),
        },
        onPick: (value) => M.PickedSetting({ key, value }),
        itemIcon: (item) => {
          const name = items.find((entry) => entry.value === item.value)?.icon;
          return name ? Icon<Msg>(name, props.icons) : undefined;
        },
      });
    const options = (rows: readonly (readonly [string, string])[]) =>
      rows.map(([value, label]) => ({ value, label }));
    const row = <C extends View.Content<Msg, Scope.Scope>>(
      key: string,
      label: string,
      description: string,
      control: C,
    ) =>
      h.div
        .key(key)
        .class(styles.row)
        .children(
          h.div
            .class(styles.rowCopy)
            .children(h.span.children(label), h.span.class(styles.caption).children(description)),
          h.div.class(styles.control).children(control),
        );
    const toggle = (key: string, label: string, description: string, initial: boolean) =>
      row(
        key,
        label,
        description,
        Switch(h, {
          radius,
          id: `${props.id}-${key}`,
          label,
          size,
          checked: model.toggles[key] ?? initial,
          onToggle: (checked) => M.ToggledSetting({ key, checked }),
          className: styles.switchLabel,
        }),
      );
    const button = (label: string) =>
      Button(h, { children: label, size: 'compact', radius, variant: 'secondary' });
    const content = (() => {
      switch (model.section) {
        case 'notifications':
          return h.div
            .key('notifications')
            .children(
              toggle('digest', 'Daily digest', 'One email each morning with what changed.', true),
              toggle('mentions', 'Mentions', 'When someone @-mentions you.', true),
              toggle('updates', 'Product updates', 'New features, once a month at most.', false),
            );
        case 'appearance':
          return h.div.key('appearance').children(
            row(
              'theme',
              'Theme',
              'Follows the system unless you pick one.',
              picker('theme', 'Theme', 'system', [
                { value: 'system', label: 'System', icon: 'monitor' },
                { value: 'light', label: 'Light', icon: 'sun' },
                { value: 'dark', label: 'Dark', icon: 'moon' },
              ]),
            ),
            row(
              'density',
              'Density',
              'Row height across lists and tables.',
              picker(
                'density',
                'Density',
                'default',
                options([
                  ['default', 'Default'],
                  ['compact', 'Compact'],
                ]),
              ),
            ),
          );
        case 'security':
          return h.div
            .key('security')
            .children(
              toggle(
                'twoFactor',
                'Two-factor authentication',
                'A code from your authenticator app at sign-in.',
                true,
              ),
              toggle('alerts', 'New sign-in alerts', 'Email when a new device signs in.', true),
              row(
                'sessions',
                'Active sessions',
                '3 devices are signed in right now.',
                button('Sign out everywhere'),
              ),
            );
        case 'members':
          return h.div.key('members').children(
            (
              [
                ['Jane Doe', 'jane@acme.com', 'owner'],
                ['Sam Park', 'sam@acme.com', 'admin'],
                ['Ravi Patel', 'ravi@acme.com', 'member'],
              ] as const
            ).map(([name, email, role]) =>
              row(
                email,
                name,
                email,
                picker(
                  `member-${email}`,
                  `Role for ${name}`,
                  role,
                  options([
                    ['owner', 'Owner'],
                    ['admin', 'Admin'],
                    ['member', 'Member'],
                  ]),
                  'borderless',
                ),
              ),
            ),
            h.div.key('invite').class(styles.invite).children(button('Invite people')),
          );
        default:
          return h.div
            .key('general')
            .class(styles.general)
            .children(
              InputGroup(h, {
                size,
                radius,
                children: [
                  InputField(h, {
                    id: `${props.id}-name`,
                    label: 'Workspace name',
                    size,
                    radius,
                    value: model.values.name ?? 'Acme Inc',
                    placeholder: 'Acme Inc',
                    onInput: (value) => M.UpdatedName({ value }),
                  }),
                ],
              }),
              h.div.children(
                row(
                  'language',
                  'Language',
                  'Used for the interface and emails.',
                  picker(
                    'language',
                    'Language',
                    'en',
                    options([
                      ['en', 'English'],
                      ['fr', 'Français'],
                      ['de', 'Deutsch'],
                      ['ja', '日本語'],
                    ]),
                  ),
                ),
                row(
                  'timezone',
                  'Timezone',
                  'Dates and reminders follow it.',
                  picker(
                    'timezone',
                    'Timezone',
                    'utc+1',
                    options([
                      ['utc-8', '(UTC−8) Pacific'],
                      ['utc-5', '(UTC−5) Eastern'],
                      ['utc+0', '(UTC+0) London'],
                      ['utc+1', '(UTC+1) Paris'],
                      ['utc+9', '(UTC+9) Tokyo'],
                    ]),
                  ),
                ),
              ),
            );
      }
    })();
    return Dialog(h, {
      open: props.open ?? model.open,
      onRequestOpen: M.ClickedTrigger(),
      onRequestClose: M.RequestedCloseDialog(),
      title: 'Settings',
      description: 'Workspace and account settings.',
      hideHeader: true,
      triggerLabel: 'Open settings',
      triggerVariant: 'secondary',
      hideTrigger: props.hideTrigger,
      width: 'xl',
      size,
      radius,
      icons: props.icons,
      className: styles.dialog,
      // Focus the selected navigation row, as upstream does: the scrollable
      // sidebar viewport would otherwise take initial focus and paint a ring
      // clipped by the dialog's rounded corners.
      content: (dialog) =>
        SidebarProvider(h, {
          props: { id: `${props.id}-sidebar`, width: '13rem' },
          onEmit: { OpenChanged: () => undefined },
          view: (sidebar) =>
            SidebarWrapper(h, sidebar, {
              shortcut: null,
              mobileBreakpoint: 640,
              className: styles.shell,
            }).children(
              SidebarPanel(
                h,
                sidebar,
                {
                  ...look,
                  collapsible: 'none',
                  height: 'h-full',
                  className: styles.sidebar,
                },
                [
                  h.div.class(styles.sidebarHeading).children(h.h2('Settings')),
                  SidebarContent(h, sidebar, look, [
                    SidebarGroup(h, sidebar, { ...look, label: 'Workspace' }, [
                      SidebarMenu(
                        h,
                        sections.map((section) => ({
                          key: section.value,
                          label: section.label,
                          icon: section.icon,
                          active: section.value === model.section,
                          onClick: M.PickedSection({ value: section.value }),
                          ...(section.value === model.section
                            ? {
                                renderButton: (decorate, children) =>
                                  dialog
                                    .initialFocus(decorate(h.button as never))
                                    .children(children),
                              }
                            : {}),
                        })),
                        { ...look, label: 'Settings sections', focusRing: false },
                      ),
                    ]),
                  ]),
                ],
              ),
              h.div.class(styles.main).children(
                h.div
                  .class(styles.panelHeading)
                  .children(
                    h.div
                      .class(styles.mobile)
                      .children(
                        h.h2('Settings'),
                        picker('section', 'Section', model.section, sections),
                      ),
                    h.h3.class(styles.desktopTitle).children(current.label),
                    h.p.class(styles.desktopDescription).children(current.description),
                  ),
                ScrollArea(h, {
                  label: `${current.label} settings`,
                  className: styles.scroll,
                  radius,
                  children: [h.div.class(styles.panel).children(content)],
                }),
              ),
            ),
        }),
    });
  },
});
