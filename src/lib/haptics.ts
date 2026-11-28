import { HAPTIC } from "@/design/tokens";

let enabled = true;
let reduced = false;
export const configureHaptics = (on: boolean, reduceMotion: boolean) => {
  enabled = on;
  reduced = reduceMotion;
};
export function haptic(kind: keyof typeof HAPTIC = "light") {
  if (!enabled || reduced) return;
  try {
    navigator.vibrate?.(HAPTIC[kind] as number | number[]);
  } catch {
    /* unsupported */
  }
}
