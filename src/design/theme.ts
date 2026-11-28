import { contrast, fitContrast, fitFill, hexToRgb, hsla, mix, rgba, rgbToHsl } from "./color";
import { FONT_FAMILIES, type FontKey } from "./tokens";

export type Mode = "light" | "dark";
export type Appearance = Mode | "system";

export interface ThemeDef {
  id: string;
  name: string;
  light: string; // base
  dark: string; // base
  tint: string; // tint hue source
}

export const THEMES: ThemeDef[] = [
  { id: "mist", name: "Mist", light: "#F5F5F7", dark: "#0B0B0D", tint: "#8E8E93" },
  { id: "graphite", name: "Graphite", light: "#F2F2F2", dark: "#000000", tint: "#6E6E73" },
  { id: "ocean", name: "Ocean", light: "#EEF4F8", dark: "#0A1218", tint: "#5B8FB0" },
  { id: "forest", name: "Forest", light: "#EFF4F0", dark: "#0A130E", tint: "#5E8A6B" },
  { id: "mint", name: "Mint", light: "#EEF6F4", dark: "#08130F", tint: "#5FA897" },
  { id: "dusk", name: "Dusk", light: "#F3F1F8", dark: "#100E17", tint: "#8076A8" },
  { id: "rose", name: "Rose", light: "#F8F0F1", dark: "#160C0E", tint: "#B0707A" },
  { id: "sand", name: "Sand", light: "#F7F3EC", dark: "#131009", tint: "#B09468" },
  { id: "ember", name: "Ember", light: "#F8F1EC", dark: "#160D08", tint: "#C07A50" },
];

export interface AccentDef {
  id: string;
  name: string;
  color: string;
  dark?: string;
}
export const ACCENTS: AccentDef[] = [
  { id: "blue", name: "Blue", color: "#3F78D0" },
  { id: "indigo", name: "Indigo", color: "#5F63C4" },
  { id: "teal", name: "Teal", color: "#2F8F9A" },
  { id: "green", name: "Green", color: "#47935E" },
  { id: "olive", name: "Olive", color: "#80903A" },
  { id: "amber", name: "Amber", color: "#C08A25" },
  { id: "orange", name: "Orange", color: "#CF6F35" },
  { id: "red", name: "Red", color: "#CB4B4B" },
  { id: "pink", name: "Pink", color: "#C75685" },
  { id: "plum", name: "Plum", color: "#96559F" },
  { id: "graphite", name: "Graphite", color: "#6B6B76" },
  { id: "mono", name: "Mono", color: "#2C2C2E", dark: "#ECECF0" },
];

/** Soft, desaturated hues for folders, tags and note labels. Resolved per mode as CSS vars. */
export const SOFT_COLORS = [
  { id: "slate", name: "Slate", h: 220, s: 0.12 },
  { id: "blue", name: "Blue", h: 212, s: 0.4 },
  { id: "teal", name: "Teal", h: 184, s: 0.36 },
  { id: "green", name: "Green", h: 140, s: 0.3 },
  { id: "olive", name: "Olive", h: 76, s: 0.3 },
  { id: "amber", name: "Amber", h: 38, s: 0.5 },
  { id: "orange", name: "Orange", h: 20, s: 0.52 },
  { id: "red", name: "Red", h: 2, s: 0.44 },
  { id: "pink", name: "Pink", h: 336, s: 0.4 },
  { id: "plum", name: "Plum", h: 285, s: 0.3 },
] as const;
export type SoftColor = (typeof SOFT_COLORS)[number]["id"];
export const softVar = (c?: string | null) => (c ? `var(--c-${c})` : "var(--ink-3)");
export const softBg = (c?: string | null) => (c ? `var(--c-${c}-soft)` : "var(--sel)");

export const getTheme = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];
export const getAccent = (id: string) => ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];

export function themeVars(themeId: string, mode: Mode, accentId: string): Record<string, string> {
  const t = getTheme(themeId);
  const dark = mode === "dark";
  const base = dark ? t.dark : t.light;
  const tint = t.tint;
  const white = "#ffffff";
  const [h0, s0] = rgbToHsl(hexToRgb(tint));
  const h = h0;
  const s = Math.min(Math.max(s0, 0.06), 0.34);
  const oled = themeId === "graphite" && dark;

  // --- surfaces
  const surface = dark ? mix(base, white, 0.035) : mix(base, white, 0.74);
  const surface2 = dark ? mix(base, white, 0.075) : mix(base, white, 0.86);
  const glassSolid = dark ? mix(base, white, 0.1) : mix(base, white, 0.92);

  // --- ink (all verified ≥ 4.5:1 on surface / glass; see scripts/contrast.ts)
  const ink = dark ? mix("#f5f5f7", tint, 0.04) : mix("#0d0d10", tint, 0.06);
  const ink2 = dark ? mix("#adadb5", tint, 0.06) : mix("#4b4b53", tint, 0.1);
  const ink3 = dark ? mix("#9a9aa3", tint, 0.06) : mix("#686870", tint, 0.08);

  // --- accent (independent from theme; fitted for AA against this theme)
  const a = getAccent(accentId);
  const accentSrc = dark && a.dark ? a.dark : a.color;
  const checkBgs = dark ? [mix(base, white, 0.14), surface2] : [base, mix(base, "#000", 0.04)];
  const accentText = fitContrast(accentSrc, checkBgs, 4.5, dark ? "lighter" : "darker");
  const { fill: accentFill, fg: accentFg } = fitFill(accentSrc, 4.5);

  const v: Record<string, string> = {
    "--bg": base,
    "--surface": surface,
    "--surface-2": surface2,
    "--glass-solid": glassSolid,
    "--ink": ink,
    "--ink-2": ink2,
    "--ink-3": ink3,
    "--sep": dark ? "rgba(255, 255, 255, 0.1)" : "rgba(60, 60, 67, 0.14)",
    "--sel": rgba(dark ? mix(tint, white, 0.2) : tint, dark ? 0.2 : 0.18),
    "--hover": dark ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.045)",

    // ambient: one hue family, ≤ 20° spread, low saturation
    "--amb-1": dark ? hsla(h, s, oled ? 0.3 : 0.36, oled ? 0.22 : 0.34) : hsla(h, s + 0.05, 0.56, 0.42),
    "--amb-2": dark ? hsla(h + 10, s, oled ? 0.22 : 0.27, oled ? 0.2 : 0.3) : "rgba(255, 255, 255, 0.95)",
    "--amb-3": dark ? hsla(h - 10, s, 0.44, oled ? 0.1 : 0.14) : hsla(h - 10, s + 0.03, 0.5, 0.3),

    // glass material
    "--glass-fill": dark ? rgba(mix(base, white, 0.16), 0.5) : rgba(mix(white, tint, 0.05), 0.56),
    "--glass-fill-clear": dark ? rgba(mix(base, white, 0.2), 0.22) : rgba(mix(white, tint, 0.04), 0.3),
    "--glass-fill-strong": dark ? rgba(mix(base, white, 0.14), 0.78) : rgba(mix(white, tint, 0.04), 0.82),
    "--glass-hi": dark ? "rgba(255, 255, 255, 0.38)" : "rgba(255, 255, 255, 0.95)",
    "--glass-lo": dark ? "rgba(255, 255, 255, 0.07)" : "rgba(255, 255, 255, 0.4)",
    "--glass-spec": dark ? "rgba(255, 255, 255, 0.16)" : "rgba(255, 255, 255, 0.7)",
    "--glass-blur-bright": dark ? "0.9" : "1.06",
    "--shadow-contact": dark ? "rgba(0, 0, 0, 0.5)" : "rgba(30, 30, 50, 0.1)",
    "--shadow-ambient": dark ? "rgba(0, 0, 0, 0.45)" : "rgba(30, 30, 60, 0.12)",
    "--inner-glow": dark ? "rgba(255, 255, 255, 0.05)" : "rgba(255, 255, 255, 0.5)",

    "--accent": accentText,
    "--accent-fill": accentFill,
    "--accent-fg": accentFg,
    "--accent-soft": rgba(accentText, dark ? 0.2 : 0.13),
    "--danger": dark ? "#ff8a84" : "#c4372f",
    "--danger-soft": dark ? "rgba(255, 138, 132, 0.16)" : "rgba(196, 55, 47, 0.1)",
    "--ok": dark ? "#7ed39a" : "#2c7a45",
  };
  for (const c of SOFT_COLORS) {
    v[`--c-${c.id}`] = hsla(c.h, c.s, dark ? 0.7 : 0.4, 1);
    v[`--c-${c.id}-soft`] = hsla(c.h, c.s + 0.1, dark ? 0.6 : 0.55, dark ? 0.2 : 0.16);
  }
  return v;
}

/** Pure AA audit used by scripts/contrast.ts and the About > Diagnostics page. */
export function auditTheme(themeId: string, mode: Mode, accentId: string) {
  const v = themeVars(themeId, mode, accentId);
  const hex = (k: string) => v[k];
  const bg = hex("--glass-solid");
  const checks = {
    ink: contrast(hex("--ink"), bg),
    ink2: contrast(hex("--ink-2"), bg),
    ink3: contrast(hex("--ink-3"), bg),
    accentOnSurface: contrast(hex("--accent"), hex("--surface")),
    accentFill: contrast(hex("--accent-fill"), hex("--accent-fg")),
  };
  return checks;
}

export interface AppearanceSettings {
  themeId: string;
  accentId: string;
  appearance: Appearance;
  font: FontKey;
  fontScale: number; // 0.85 – 1.3
  density: "comfortable" | "compact";
  reduceTransparency: boolean;
  reduceMotion: boolean;
}

export const systemMode = (): Mode =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
export const resolveMode = (a: Appearance): Mode => (a === "system" ? systemMode() : a);

export function applyAppearance(s: AppearanceSettings) {
  const root = document.documentElement;
  const mode = resolveMode(s.appearance);
  const vars = themeVars(s.themeId, mode, s.accentId);
  for (const k in vars) root.style.setProperty(k, vars[k]);
  root.style.setProperty("--font-ui", FONT_FAMILIES[s.font]);
  root.style.setProperty("--type-scale", String(s.fontScale));
  root.style.setProperty("--density", s.density === "compact" ? "0.82" : "1");
  root.style.colorScheme = mode;
  root.classList.toggle("dark", mode === "dark");
  root.classList.toggle("rt", s.reduceTransparency);
  root.classList.toggle("rm", s.reduceMotion);
  root.classList.toggle("fg-dark", vars["--accent-fg"] === "#000000");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", vars["--bg"]);
}
