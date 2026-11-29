export { SearchField as SidebarSearchField } from '../sidebar/blocks';

import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';
import { Icon } from '../icons';
import { KeyCaps } from '../key-cap';
import {
  launcherIconClass,
  launcherBadgeClass,
  type SearchLauncherOptions,
} from '../../shared/sidebar-search-field/launcher';

/** Command-palette launcher on the same sidebar row grid as the search input. */
export function SidebarSearchLauncher<Msg>(
  h: Html.H<Msg>,
  props: SearchLauncherOptions & { readonly label: View.Content<Msg>; readonly onSearch: Msg },
) {
  const size = props.compact ? '14' : '16';
  return [
    h.button
      .attrs({
        type: 'button',
        'data-sidebar': 'menu-button',
        'data-size': 'default',
        tabindex: '0',
      })
      .class(props.className)
      .style(props.style)
      .on('click', props.onSearch)
      .children(
        Icon<Msg>('search', props.icons, { className: launcherIconClass }).attrs({
          width: size,
          height: size,
        }),
        props.label,
      ),
    h.div
      .attr('data-sidebar', 'menu-badge')
      .class(launcherBadgeClass)
      .style({ fontVariationSettings: "'wght' 400, 'opsz' 14" })
      .children(KeyCaps(h, { keys: props.shortcut })),
  ] as const;
}
