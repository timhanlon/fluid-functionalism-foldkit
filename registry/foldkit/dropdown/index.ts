import * as dStyle from '../../shared/dropdown/classes';
import * as popupStyle from '../../shared/popup/classes';
import { Menu as Primitive } from '@foldkit/ui';
import { Submodel } from 'foldkit';
import { childAttributes, type Attribute, type Html, type ChildAttribute } from 'foldkit/html';
import * as Button from '../button';
import { Mounted, rowContent } from '../popup';

import type { Selection } from './panel';
import { Model, Message } from './state';
export * as Panel from './panel';
export * as Searchable from './searchable';
export * as Tree from './tree';

export { Model, Message, init, update, type OutMessage } from './state';
const behavior = Primitive.create<string>();

export interface Item {
  readonly action?: boolean;
  readonly value: string;
  readonly label: string;
  readonly icon?: Html;
  /** Static content before the icon. Use renderLeading for parent handlers or Mounts. */
  readonly leading?: Html;
  readonly trailing?: Html;
  readonly shortcut?: string | readonly string[];
  /** A destructive action: label and primary icon use the destructive color. */
  readonly destructive?: boolean;
  readonly disabled?: boolean;
  readonly group?: string;
  /** Empty text keeps the group separator without adding a heading. */
  readonly groupLabel?: string;
}
interface Trigger {
  readonly attributes: readonly (Attribute<Message> | ChildAttribute)[];
  readonly children: readonly Html[];
}
export interface Props {
  readonly buttonClassName?: string;
  readonly anchorTriggerId?: string;
  readonly hideTrigger?: boolean;
  readonly submenu?: boolean;
  readonly surfaceLevel?: number;
  readonly anchorOffset?: number;
  readonly popupClassName?: string;
  readonly popupAttributes?: readonly ChildAttribute[];
  readonly heldIndex?: number;
  readonly itemToAttributes?: (value: string, index: number) => readonly ChildAttribute[];
  readonly renderItemsHeader?: () => Html;
  readonly renderItemsFooter?: () => Html;
  readonly scrollFade?: boolean;
  readonly selection?: Selection;
  readonly chevron?: boolean;
  readonly items: readonly Item[];
  /** Parent-owned leading content. Its clicks do not activate the row. */
  readonly renderLeading?: (item: Item, index: number) => Html | null;
  readonly label: string;
  readonly disabled?: boolean;
  readonly size?: 'default' | 'compact';
  readonly radius?: 'rounded' | 'pill' | 'sharp';
  readonly icons?: string;
  readonly variant?: Button.Variant;
  readonly icon?: Html;
  readonly placement?: Primitive.AnchorConfig['placement'];
  /** Replaces the Button-styled trigger (ColorPicker's format menu). */
  readonly trigger?: Trigger | ((open: boolean) => Trigger);
  /** false: checked rows mark themselves by background and weight only. */
  readonly checkmarks?: boolean;
  /** Render the popup in place instead of portalling it to the body (inside
   * another popup, so presses in it stay inside that popup). */
  readonly portal?: boolean;
  /** Pass outside clicks through for a persistently open illustrative menu. */
  readonly backdrop?: 'dismiss' | 'passthrough';
  /** The wrapper's class ("contents" lets a custom trigger sit in its
   * parent's layout, as a sidebar row's own button). */
  readonly rootClassName?: string;
  /** Gap between trigger and popup (default 6). */
  readonly anchorGap?: number;
}
export const view = Submodel.defineView<Model, Message, Props>((model, props, h) => {
  const trigger =
    (typeof props.trigger === 'function' ? props.trigger(model.isOpen) : props.trigger) ??
    Button.decoration(
      {
        active: model.isOpen,
        children: [props.label],
        disabled: props.disabled,
        size: props.size,
        radius: props.radius,
        variant: props.variant ?? 'ghost',
        className: props.buttonClassName,
        leadingIcon: props.icon,
        trailingIcon:
          props.chevron === false
            ? undefined
            : h.svg(
                [
                  h.AriaHidden(true),
                  h.Attribute('viewBox', '0 0 24 24'),
                  h.Attribute('fill', 'none'),
                  h.Attribute('stroke', 'currentColor'),
                  h.Attribute('stroke-width', '1.5'),
                  h.Attribute('stroke-linecap', 'round'),
                  h.Attribute('stroke-linejoin', 'round'),
                ],
                [h.path([h.Attribute('d', 'm6 9 6 6 6-6')], [])],
              ),
      },
      h,
    );
  const byValue = new Map(props.items.map((item) => [item.value, item]));
  const groupLabels = new Map(
    props.items
      .filter((item) => item.group !== undefined)
      .map((item) => [item.group!, item.groupLabel ?? item.group!]),
  );
  const menu = h.submodel({
    slotId: 'behavior',
    model,
    view: behavior.view,
    toParentMessage: (message) => Message.Scoped({ message, lifetime: model.lifetime }),
    viewInputs: {
      items: props.items.map((item) => item.value),
      itemToSearchText: (value) => byValue.get(value)!.label,
      isItemDisabled: (value) => !!byValue.get(value)?.disabled,
      isButtonDisabled: props.disabled,
      className: 'contents',
      buttonContent: h.span(
        [h.Class(dStyle.triggerContent), h.DataAttribute('dropdown-trigger-content', '')],
        trigger.children,
      ),
      buttonAttributes: [
        ...trigger.attributes.flatMap((attribute) =>
          'attribute' in attribute ? [attribute] : childAttributes([attribute]),
        ),
        ...(props.hideTrigger
          ? childAttributes([h.Hidden(true), h.Style({ display: 'none' })])
          : []),
      ],
      itemsClassName: dStyle.menu(props.submenu, props.popupClassName),
      itemsAttributes: [
        ...childAttributes([
          h.DataAttribute('popup', ''),
          h.DataAttribute('dropdown-popup', ''),
          ...(props.anchorTriggerId ? [h.AriaLabelledBy(props.anchorTriggerId)] : []),
          h.DataAttribute('size', props.size ?? 'default'),
          h.DataAttribute('radius', props.radius === 'sharp' ? 'sharp' : 'rounded'),
          h.DataAttribute('selection', props.selection?.mode ?? 'none'),
          h.DataAttribute('surface-level', String(props.surfaceLevel ?? 3)),
          ...(props.heldIndex === undefined
            ? []
            : [h.DataAttribute('held-index', String(props.heldIndex))]),
        ]),
        ...(props.popupAttributes ?? []),
      ],
      renderItemsHeader: props.renderItemsHeader,
      renderItemsFooter: props.renderItemsFooter,
      itemsScrollClassName: `${popupStyle.viewport} ${props.scrollFade === false ? '' : 'scroll-fade'}`,
      itemsScrollAttributes: childAttributes([
        h.DataAttribute('popup-viewport', ''),
        h.OnMount(Mounted()),
      ]),
      backdropClassName: props.submenu
        ? 'hidden'
        : `${popupStyle.shield} ${props.backdrop === 'passthrough' ? ' pointer-events-none' : ''}`,
      backdropAttributes: childAttributes([
        h.DataAttribute('popup-backdrop', ''),
        h.DataAttribute('dropdown-backdrop', ''),
        h.AriaHidden(true),
        h.Style({
          pointerEvents: props.backdrop === 'passthrough' ? 'none' : 'auto',
        }),
        ...(props.submenu || props.backdrop === 'passthrough'
          ? []
          : [
              h.DataAttribute('slot', 'popup-shield'),
              h.DataAttribute('shield-for', `${model.id}-items`),
            ]),
      ]),
      anchorTriggerId: props.anchorTriggerId ?? Primitive.buttonId(model.id),
      anchor: {
        placement: props.placement ?? 'bottom-start',
        gap: props.anchorGap ?? 6,
        offset: props.anchorOffset ?? 0,
        padding: 8,
        portal: props.portal ?? true,
      },
      itemGroupKey: (value) => byValue.get(value)?.group ?? '',
      groupToHeading: (key) => {
        const label = groupLabels.get(key) ?? key;
        return label
          ? {
              content: h.span(
                [h.Class(popupStyle.heading), h.DataAttribute('popup-heading', '')],
                [label],
              ),
            }
          : undefined;
      },
      groupClassName: popupStyle.group,
      separatorClassName: popupStyle.separator,
      itemToConfig: (value) => {
        const selection = props.selection;
        const checked = byValue.get(value)?.action
          ? undefined
          : selection?.mode === 'single'
            ? selection.value === value
            : selection?.mode === 'multiple'
              ? selection.values.includes(value)
              : undefined;
        return {
          className: popupStyle.row,
          attributes: [
            ...childAttributes([
              h.DataAttribute(
                'dropdown-index',
                String(props.items.findIndex((item) => item.value === value)),
              ),
              h.DataAttribute('dropdown-label', byValue.get(value)!.label),
              h.AriaLabel(byValue.get(value)!.label),
              ...(checked === undefined
                ? []
                : [
                    h.Role(selection?.mode === 'multiple' ? 'menuitemcheckbox' : 'menuitemradio'),
                    h.AriaChecked(checked),
                  ]),
            ]),
            ...(props.itemToAttributes?.(
              value,
              props.items.findIndex((item) => item.value === value),
            ) ?? []),
          ],
          content: rowContent(
            {
              ...byValue.get(value)!,
              leading:
                props.renderLeading?.(
                  byValue.get(value)!,
                  props.items.findIndex((item) => item.value === value),
                ) ?? byValue.get(value)!.leading,
              check: checked !== undefined && props.checkmarks !== false,
            },
            h,
          ),
        };
      },
    },
  });
  return h.div(
    [
      h.Key(`menu:${model.id}:${model.lifetime}`),
      h.Class(props.rootClassName ?? 'inline-flex'),
      h.DataAttribute('dropdown', ''),
      h.DataAttribute('dropdown-lifetime', String(model.lifetime)),
      h.OnUnmount(Message.Unmounted({ lifetime: model.lifetime })),
    ],
    [menu],
  );
});
