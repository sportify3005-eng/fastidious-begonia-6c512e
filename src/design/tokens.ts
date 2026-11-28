// Non-color design tokens. CSS counterparts live in index.css (@theme) — keep in sync.
export const SPRING = {
  /** default interactive spring (response ≈ .4s, damping ≈ .85) */
  ui: { type: "spring", stiffness: 380, damping: 32, mass: 1 } as const,
  /** softer, for sheets & morphs */
  soft: { type: "spring", stiffness: 300, damping: 30, mass: 1 } as const,
  /** snappy, for press feedback */
  press: { type: "spring", stiffness: 600, damping: 34, mass: 0.8 } as const,
};
export const FADE = { duration: 0.16, ease: "easeOut" } as const;

export const SIZE = {
  navBar: 44,
  tabBar: 49,
  row: 44,
  target: 44,
  sidebar: 264,
  listPane: 340,
  maxReading: 720,
};

export const BREAKPOINT = { tablet: 768, desktop: 1024 };

export const HAPTIC = {
  light: 8,
  medium: 14,
  success: [10, 40, 12],
  warning: [18, 50, 18],
} as const;

export const FONT_FAMILIES = {
  system: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", Inter, "Segoe UI", Roboto, system-ui, sans-serif`,
  serif: `"New York", ui-serif, "Iowan Old Style", "Palatino Linotype", Georgia, serif`,
  mono: `"SF Mono", ui-monospace, Menlo, Consolas, monospace`,
  rounded: `ui-rounded, "SF Pro Rounded", "Nunito", -apple-system, system-ui, sans-serif`,
} as const;
export type FontKey = keyof typeof FONT_FAMILIES;
