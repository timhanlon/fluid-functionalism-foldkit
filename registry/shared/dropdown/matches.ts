export const matches = <Item extends { readonly label: string }>(
  items: readonly Item[],
  query: string,
): readonly Item[] =>
  items.filter((item) => item.label.toLowerCase().includes(query.toLowerCase()));
