import { useMemo, type CSSProperties } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { ACCENTS, THEMES, resolveMode, themeVars, type ThemeDef } from "@/design/theme";
import { SPRING } from "@/design/tokens";
import { cn } from "@/utils/cn";
import { useData } from "@/store/data";
import { haptic } from "@/lib/haptics";
import { Icon } from "@/components/ui/Icon";

/** Live mini-render: ambient, glass bar, note card — rendered with the theme's own tokens. */
function ThemePreview({ theme, selected, onPick }: { theme: ThemeDef; selected: boolean; onPick: () => void }) {
  const appearance = useData((s) => s.settings.appearance);
  const accent = useData((s) => s.settings.accentId);
  const mode = resolveMode(appearance);
  const vars = useMemo(() => themeVars(theme.id, mode, accent), [theme.id, mode, accent]);
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      transition={SPRING.press}
      onClick={() => { haptic("light"); onPick(); }}
      aria-pressed={selected}
      aria-label={`${theme.name} theme`}
      className="text-left"
    >
      <div
        className={cn("relative h-[118px] overflow-hidden rounded-r3 transition-shadow duration-300", selected ? "shadow-[0_0_0_2px_var(--accent)]" : "shadow-[0_0_0_0.5px_var(--sep)]")}
        style={{ ...(vars as CSSProperties), background: "var(--bg)", color: "var(--ink)" }}
      >
        <i className="absolute -left-8 -top-10 size-28 rounded-full" style={{ background: "radial-gradient(closest-side, var(--amb-1), transparent)" }} />
        <i className="absolute -right-10 top-10 size-28 rounded-full" style={{ background: "radial-gradient(closest-side, var(--amb-2), transparent)" }} />
        <i className="absolute -bottom-12 left-2 size-32 rounded-full" style={{ background: "radial-gradient(closest-side, var(--amb-3), transparent)" }} />
        <div className="glass glass-2 absolute inset-x-2 top-2 flex h-[18px] items-center gap-1 rounded-full px-1.5" style={{ borderRadius: 999 }}>
          <span className="size-1.5 rounded-full" style={{ background: "var(--accent)" }} />
          <span className="h-1 w-8 rounded-full" style={{ background: "var(--ink-3)", opacity: 0.6 }} />
        </div>
        <div className="glass glass-1 absolute inset-x-2 top-[34px] rounded-r2 p-2" style={{ borderRadius: 10 }}>
          <span className="block h-1.5 w-12 rounded-full" style={{ background: "var(--ink)" }} />
          <span className="mt-1.5 block h-1 w-full rounded-full" style={{ background: "var(--ink-3)", opacity: 0.55 }} />
          <span className="mt-1 block h-1 w-3/4 rounded-full" style={{ background: "var(--ink-3)", opacity: 0.55 }} />
        </div>
        <div className="glass glass-1 absolute inset-x-2 bottom-2 flex h-6 items-center gap-1.5 rounded-r2 px-2" style={{ borderRadius: 10 }}>
          <span className="size-2.5 rounded-full" style={{ background: "var(--accent-fill)" }} />
          <span className="h-1 w-10 rounded-full" style={{ background: "var(--ink-3)", opacity: 0.55 }} />
        </div>
        {selected && (
          <span className="absolute right-1.5 top-8 grid size-4 place-items-center rounded-full" style={{ background: "var(--accent-fill)", color: "var(--accent-fg)" }}>
            <Icon icon={Check} size={10} strokeWidth={3} />
          </span>
        )}
      </div>
      <div className={cn("mt-1.5 text-center text-foot", selected ? "font-semibold text-ink" : "text-ink-2")}>{theme.name}</div>
    </motion.button>
  );
}

export function ThemeGrid() {
  const themeId = useData((s) => s.settings.themeId);
  const set = useData((s) => s.setSettings);
  return (
    <div className="grid grid-cols-3 gap-x-3 gap-y-3 sm:grid-cols-3">
      {THEMES.map((t) => (
        <ThemePreview key={t.id} theme={t} selected={t.id === themeId} onPick={() => set({ themeId: t.id })} />
      ))}
    </div>
  );
}

export function AccentRow() {
  const accentId = useData((s) => s.settings.accentId);
  const themeId = useData((s) => s.settings.themeId);
  const appearance = useData((s) => s.settings.appearance);
  const set = useData((s) => s.setSettings);
  const mode = resolveMode(appearance);
  return (
    <div>
      <div className="grid grid-cols-6 gap-y-3" role="radiogroup" aria-label="Accent color">
        {ACCENTS.map((a) => {
          const on = a.id === accentId;
          const v = themeVars(themeId, mode, a.id);
          return (
            <button key={a.id} role="radio" aria-checked={on} aria-label={a.name} onClick={() => { haptic("light"); set({ accentId: a.id }); }} className="mx-auto grid size-11 place-items-center">
              <motion.span
                animate={{ scale: on ? 1 : 0.88 }}
                transition={SPRING.ui}
                className={cn("grid size-8 place-items-center rounded-full", on && "ring-2 ring-offset-2 ring-offset-transparent")}
                style={{ background: v["--accent-fill"], color: v["--accent-fg"], ["--tw-ring-color" as string]: v["--accent-fill"] }}
              >
                {on && <Icon icon={Check} size={15} strokeWidth={3} />}
              </motion.span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-center text-foot text-ink-3">{ACCENTS.find((a) => a.id === accentId)?.name}</p>
    </div>
  );
}
