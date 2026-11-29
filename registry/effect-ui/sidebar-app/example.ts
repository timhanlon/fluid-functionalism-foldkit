import { Command, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { Effect, Schema } from 'effect';
import { SidebarApp, NAV_SECTIONS, exitDurationMs } from './index';

const M = UiSchema.TaggedEnum({
  Route: { path: Schema.String },
  Open: {},
  Close: {},
  Exited: {},
});
const Wait = Command.make('WaitDrawer', { args: {}, mode: 'switch' }, () =>
  Effect.sleep(exitDurationMs).pipe(Effect.as(M.Exited())),
);

export const Starter = Html.component({
  name: 'Starter',
  model: Schema.Struct({ path: Schema.String, open: Schema.Boolean, closing: Schema.Boolean }),
  message: M,
}).make({
  init: () => ({ path: '/', open: false, closing: false }),
  update: ($, message) => {
    const close = () =>
      $.model.open && !$.model.closing
        ? $.evolve({ closing: true }).run(Wait.make({}))
        : $.evolve({});
    return M.match(message, {
      Route: ({ path }) =>
        $.model.open && !$.model.closing
          ? $.evolve({ path, closing: true }).run(Wait.make({}))
          : $.evolve({ path }),
      Open: () => $.evolve({ open: true, closing: false }),
      Close: close,
      Exited: () => ($.model.closing ? $.evolve({ open: false, closing: false }) : $.evolve({})),
    });
  },
  view: (h, model) => {
    const item = NAV_SECTIONS.flatMap((section) => section.items).find(
      (item) => item.href === model.path,
    );
    return SidebarApp(h, {
      id: 'starter-nav',
      activePath: model.path,
      onNavigate: (item) => M.Route({ path: item.href }),
      onOpenDrawer: M.Open(),
      onCloseDrawer: M.Close(),
      mobileOpen: model.open,
      mobileClosing: model.closing,
      children: h.h1.children(item?.label ?? 'Home'),
    });
  },
});
