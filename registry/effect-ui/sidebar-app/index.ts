import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import {
  SidebarProvider,
  SidebarWrapper,
  SidebarPanel,
  SidebarHeader,
  SidebarFooter,
  SidebarContent,
  SidebarGroup,
  SidebarInset,
  SidebarMenu,
  type SidebarLook,
  type SidebarParts,
} from '../sidebar';
import {
  SidebarWorkspaceHeader,
  WorkspaceTile,
  type WorkspaceHeaderProps,
} from '../sidebar-workspace-header';
import { SidebarSearchField } from '../sidebar-search-field';
import { SidebarUserFooter } from '../sidebar-user-footer';
import { SidebarInsetTopbar } from '../sidebar-inset-topbar';
import { MobileDrawer } from '../mobile-drawer';
import { NAV_SECTIONS, type NavSection, type NavItem } from '../../shared/sidebar-app/nav-data';
export { NAV_SECTIONS, type NavSection, type NavItem };
export { exitDurationMs } from '../mobile-drawer';

export interface SidebarAppProps<Msg, C extends View.Input<Msg, any>> extends SidebarLook {
  readonly id: string;
  readonly defaultOpen?: boolean;
  readonly mobileOpen?: boolean;
  readonly mobileClosing?: boolean;
  readonly onOpenDrawer: Msg;
  readonly onCloseDrawer: Msg;
  readonly activePath: string;
  readonly sections?: readonly NavSection[];
  readonly onNavigate?: (item: NavItem) => Msg;
  readonly onOpenChange?: (open: boolean) => Msg;
  readonly onNew?: Msg;
  readonly workspace?: Partial<WorkspaceHeaderProps<Msg>>;
  readonly user?: Parameters<typeof SidebarUserFooter<Msg>>[1];
  readonly search?: Parameters<typeof SidebarSearchField<Msg>>[1];
  readonly topbar?: View.Children<Msg, never>;
  readonly children: C;
}

export function SidebarApp<Msg, C extends View.Input<Msg, any>>(
  h: Html.H<Msg>,
  props: SidebarAppProps<Msg, C>,
) {
  const look = { size: props.size, radius: props.radius, icons: props.icons };
  const navigation = (sidebar: SidebarParts) =>
    [
      SidebarHeader(h).children(
        SidebarWorkspaceHeader(h, sidebar, {
          name: 'Acme Inc',
          tile: WorkspaceTile(h, 'A', look),
          ...look,
          ...props.workspace,
        }),
        SidebarSearchField(h, { ...look, ...props.search }),
        props.onNew !== undefined
          ? SidebarMenu(h, [{ key: 'new', label: 'New', icon: 'plus', onClick: props.onNew }], {
              ...look,
              label: 'Actions',
            })
          : null,
      ),
      SidebarContent(
        h,
        sidebar,
        look,
        (props.sections ?? NAV_SECTIONS).map((section) =>
          SidebarGroup(
            h,
            sidebar,
            { ...look, key: section.label, label: section.label, collapsible: true },
            [
              SidebarMenu(
                h,
                section.items.map((item) => ({
                  key: item.href,
                  label: item.label,
                  icon: item.icon,
                  active: props.activePath === item.href,
                  badge: item.badge,
                  ...(props.onNavigate ? { onClick: props.onNavigate(item) } : { href: item.href }),
                })),
                { ...look, label: section.label },
              ),
            ],
          ),
        ),
      ),
      SidebarFooter(h).children(
        SidebarUserFooter(h, {
          ...look,
          name: 'Jane Doe',
          disabled: !props.user?.menu && !props.user?.render && props.user?.onClick === undefined,
          avatar: h.span
            .class(
              'flex size-5 items-center justify-center rounded-full bg-muted-foreground text-[10px] text-background',
            )
            .children('J'),
          ...props.user,
        }),
      ),
    ] as const;
  return SidebarProvider(h, {
    key: props.id + '-sidebar',
    props: { id: props.id + '-sidebar', defaultOpen: props.defaultOpen },
    onEmit: { OpenChanged: ({ open }) => props.onOpenChange?.(open) },
    view: (sidebar) => {
      const triggerId = props.id + '-mobile-trigger';
      const open = sidebar.isMobile && props.mobileOpen === true;
      return h.div.children(
        SidebarWrapper(h, sidebar, { peek: 'hover', shortcut: sidebar.isMobile ? null : undefined })
          .attr('inert', open ? '' : undefined)
          .children(
            sidebar.isMobile
              ? null
              : SidebarPanel(
                  h,
                  sidebar,
                  { ...look, variant: 'inset', peek: 'hover' },
                  navigation(sidebar),
                ),
            SidebarInset(h, look).children(
              h.div
                .class('hidden md:block')
                .children(SidebarInsetTopbar(h, sidebar, look, '', props.topbar)),
              h.header.class('flex h-12 items-center gap-2 px-4 md:hidden').children(
                h.button
                  .attrs({
                    id: triggerId,
                    type: 'button',
                    'aria-haspopup': 'dialog',
                    'aria-expanded': String(open),
                  })
                  .on('click', props.onOpenDrawer)
                  .children('Open navigation'),
                props.topbar,
              ),
              h.section.class('flex flex-1 flex-col gap-4 p-4').children(props.children),
            ),
          ),
        MobileDrawer(h, {
          open,
          closing: open && props.mobileClosing === true,
          triggerId,
          onClose: props.onCloseDrawer,
          children: open ? navigation(sidebar) : [],
        }),
      );
    },
  });
}
