export { searchField } from '../sidebar/blocks';

import type { Html, HtmlBuilder } from 'foldkit/html';
import { icon } from '../icons';
import { keys } from '../key-cap';
import {
  launcherIconClass,
  launcherBadgeClass,
  type SearchLauncherOptions,
} from '../../shared/sidebar-search-field/launcher';

/** Command-palette launcher on the same sidebar row grid as the search input. */
export function searchLauncher<P>(
  h: HtmlBuilder<P>,
  props: SearchLauncherOptions & { readonly label: Html; readonly onSearch: P },
): readonly Html[] {
  const size = props.compact ? '14' : '16';
  return [
    h.button(
      [
        h.Type('button'),
        h.DataAttribute('sidebar', 'menu-button'),
        h.DataAttribute('size', 'default'),
        h.Tabindex(0),
        h.Class(props.className),
        h.Style(props.style),
        h.OnClick(props.onSearch, { propagation: 'Stop' }),
      ],
      [
        icon('search', props.icons, h, {
          className: launcherIconClass,
          attributes: [h.Attribute('width', size), h.Attribute('height', size)],
        }),
        props.label,
      ],
    ),
    h.div(
      [
        h.DataAttribute('sidebar', 'menu-badge'),
        h.Class(launcherBadgeClass),
        h.Style({ fontVariationSettings: "'wght' 400, 'opsz' 14" }),
      ],
      [keys({ keys: props.shortcut }, h)],
    ),
  ];
}
