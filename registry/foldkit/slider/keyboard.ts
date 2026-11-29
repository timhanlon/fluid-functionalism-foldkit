import type { Attribute, ChildAttribute } from 'foldkit/html';

/** Route Shift+arrows through the kit's existing ten-step Page navigation. */
export function shiftNavigation(attributes: readonly ChildAttribute[]): readonly ChildAttribute[] {
  return attributes.map((child) => {
    const attribute = child.attribute as Attribute<unknown>;
    if (attribute._tag !== 'OnKeyDownPreventDefault') return child;
    return {
      ...child,
      attribute: {
        ...attribute,
        f: (key: string, modifiers: Parameters<typeof attribute.f>[1]) => {
          if (modifiers.shiftKey) {
            if (key === 'ArrowLeft' || key === 'ArrowDown') key = 'PageDown';
            if (key === 'ArrowRight' || key === 'ArrowUp') key = 'PageUp';
          }
          return attribute.f(key, modifiers);
        },
      },
    };
  });
}
