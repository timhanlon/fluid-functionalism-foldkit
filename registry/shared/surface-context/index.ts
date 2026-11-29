/** The current substrate. Forward this level to child panels or popup props. */
export const pageSurface = 1;

export function clampSurface(level: number): number {
  return Math.max(1, Math.min(8, level));
}

export function elevatedSurface(substrate: number, offset: number): number {
  return clampSurface(clampSurface(substrate) + offset);
}

/** Read a scoped substrate in a view, including content rendered in portals. */
export function SurfaceProvider<Content>(props: {
  readonly value: number;
  readonly children: (level: number) => Content;
}): Content {
  return props.children(clampSurface(props.value));
}
