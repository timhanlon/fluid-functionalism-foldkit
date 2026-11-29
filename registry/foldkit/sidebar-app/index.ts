import { Effect, Schema } from 'effect';
import { Command, type Update } from 'foldkit';
import { defineMessageUnion } from 'foldkit/message';
import type { Html } from 'foldkit/html';
import * as Sidebar from '../sidebar';
import { mobileDrawer, exitDurationMs } from '../mobile-drawer';
import {
  workspaceHeader,
  workspaceTile,
  type WorkspaceHeaderProps,
} from '../sidebar-workspace-header';
import { userFooter } from '../sidebar-user-footer';
import { searchField } from '../sidebar-search-field';
import { insetTopbar } from '../sidebar-inset-topbar';
import { NAV_SECTIONS, type NavItem, type NavSection } from '../../shared/sidebar-app/nav-data';
export { NAV_SECTIONS, type NavItem, type NavSection };

export const Model = Schema.Struct({
  sidebar: Sidebar.Model,
  mobileOpen: Schema.Boolean,
  mobileClosing: Schema.Boolean,
});
export type Model = typeof Model.Type;

export const Message = defineMessageUnion({
  Sidebar: { message: Sidebar.Message },
  OpenedDrawer: {},
  ClosedDrawer: {},
  DrawerExited: {},
});
export type Message = typeof Message.Type;

const WaitForExit = Command.define('SidebarApp.DrawerExit', {
  messages: [Message.DrawerExited],
  execute: Effect.sleep(exitDurationMs).pipe(Effect.as(Message.DrawerExited())),
});

export const init = (config: Sidebar.InitConfig): Model => ({
  sidebar: Sidebar.init(config),
  mobileOpen: false,
  mobileClosing: false,
});

export function update(
  model: Model,
  message: Message,
): Update.ReturnWithOutMessage<Model, Message, Sidebar.OutMessage> {
  switch (message._tag) {
    case 'Sidebar': {
      if (message.message._tag === 'Toggled' && model.sidebar.isMobile)
        return update(model, model.mobileOpen ? Message.ClosedDrawer() : Message.OpenedDrawer());
      const result = Sidebar.update(model.sidebar, message.message);
      const desktop = !result.model.isMobile;
      return {
        model: {
          ...model,
          sidebar: result.model,
          mobileOpen: !desktop && model.mobileOpen,
          mobileClosing: !desktop && model.mobileClosing,
        },
        commands: (result.commands ?? []).map((command) =>
          Command.mapMessage(command, (message) => Message.Sidebar({ message })),
        ),
        ...(result.outMessage ? { outMessage: result.outMessage } : {}),
      };
    }
    case 'OpenedDrawer':
      return { model: { ...model, mobileOpen: true, mobileClosing: false } };
    case 'ClosedDrawer':
      return model.mobileOpen && !model.mobileClosing
        ? { model: { ...model, mobileClosing: true }, commands: [WaitForExit()] }
        : { model };
    case 'DrawerExited':
      return {
        model: model.mobileClosing ? { ...model, mobileOpen: false, mobileClosing: false } : model,
      };
  }
}

export interface Props<P> {
  readonly activePath: string;
  readonly sections?: readonly NavSection[];
  readonly onNavigate?: (item: NavItem) => P;
  readonly onNew?: P;
  readonly workspace?: Partial<WorkspaceHeaderProps<P>>;
  readonly user?: Parameters<typeof userFooter<P>>[1];
  readonly search?: Parameters<typeof searchField<P>>[1];
  readonly topbar?: readonly Html[];
  readonly children: readonly Html[];
}

export function view<P>(
  model: Model,
  props: Props<P>,
  kit: Omit<Sidebar.Kit<P>, 'toMessage'> & { readonly toMessage: (message: Message) => P },
): Html {
  const { h, toMessage } = kit;
  const sidebarKit: Sidebar.Kit<P> = {
    ...kit,
    toMessage: (message) => toMessage(Message.Sidebar({ message })),
  };
  const shell = model.sidebar;
  const triggerId = shell.id + '-mobile-trigger';
  const navigation = () => [
    Sidebar.header(
      [
        workspaceHeader(
          shell,
          { name: 'Acme Inc', tile: workspaceTile('A', sidebarKit), ...props.workspace },
          sidebarKit,
        ),
        searchField(sidebarKit, props.search),
        props.onNew !== undefined
          ? Sidebar.menu(
              [{ key: 'new', label: 'New', icon: 'plus', onClick: props.onNew }],
              { label: 'Actions' },
              sidebarKit,
            )
          : null,
      ],
      sidebarKit,
    ),
    Sidebar.content(
      shell,
      (props.sections ?? NAV_SECTIONS).map((section) =>
        Sidebar.group(
          shell,
          { key: section.label, label: section.label, collapsible: true },
          [
            Sidebar.menu(
              section.items.map((item) => ({
                key: item.href,
                label: item.label,
                icon: item.icon,
                active: props.activePath === item.href,
                badge: item.badge,
                ...(props.onNavigate ? { onClick: props.onNavigate(item) } : { href: item.href }),
              })),
              { label: section.label },
              sidebarKit,
            ),
          ],
          sidebarKit,
        ),
      ),
      sidebarKit,
    ),
    Sidebar.footer(
      [
        userFooter(sidebarKit, {
          name: 'Jane Doe',
          disabled: !props.user?.menu && !props.user?.render && props.user?.onClick === undefined,
          avatar: h.span(
            [
              h.Class(
                'flex size-5 items-center justify-center rounded-full bg-muted-foreground text-[10px] text-background',
              ),
            ],
            ['J'],
          ),
          ...props.user,
        }),
      ],
      sidebarKit,
    ),
  ];
  return h.div(
    [],
    [
      Sidebar.provider(
        shell,
        { peek: 'hover', ...(model.mobileOpen ? { attributes: [h.Inert(true)] } : {}) },
        [
          ...(!shell.isMobile
            ? Sidebar.sidebar(shell, { variant: 'inset', peek: 'hover' }, navigation(), sidebarKit)
            : []),
          Sidebar.inset(
            [
              h.div(
                [h.Class('hidden md:block')],
                [insetTopbar(shell, props.topbar ?? [], sidebarKit)],
              ),
              h.header(
                [h.Class('flex h-12 items-center gap-2 px-4 md:hidden')],
                [
                  h.button(
                    [
                      h.Id(triggerId),
                      h.Type('button'),
                      h.Attribute('aria-haspopup', 'dialog'),
                      h.AriaExpanded(model.mobileOpen),
                      h.OnClick(toMessage(Message.OpenedDrawer())),
                    ],
                    ['Open navigation'],
                  ),
                  ...(props.topbar ?? []),
                ],
              ),
              h.section([h.Class('flex flex-1 flex-col gap-4 p-4')], props.children),
            ],
            sidebarKit,
          ),
        ],
        sidebarKit,
      ),
      mobileDrawer(h, {
        open: model.mobileOpen,
        closing: model.mobileClosing,
        triggerId,
        onClose: toMessage(Message.ClosedDrawer()),
        children: model.mobileOpen ? navigation() : [],
      }),
    ],
  );
}
