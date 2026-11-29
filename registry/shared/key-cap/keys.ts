/** Fluid f801409: modifiers and plus/space separators; a trailing + is a key. */
export const splitKeys = (combo: string): string[] => combo.match(/[⌘⇧⌥⌃]|[^⌘⇧⌥⌃+\s]+|\+$/g) ?? [];
