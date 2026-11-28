import { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { FileText, ListChecks, Palette, ShieldCheck, Slash } from "lucide-react";
import { useData } from "@/store/data";
import { THEMES, themeVars, resolveMode } from "@/design/theme";
import { SPRING } from "@/design/tokens";
import { cn } from "@/utils/cn";
import { Glass, GlassButton, MGlass } from "@/components/ui/Glass";
import { Segmented } from "@/components/ui/Controls";
import { Icon } from "@/components/ui/Icon";
import { AccentRow } from "@/components/settings/ThemePicker";
import { haptic } from "@/lib/haptics";

const STEPS = [
  { icon: ShieldCheck, title: "Notes that stay yours", text: "Everything is stored on this device. No accounts, no cloud, and it works fully offline." },
  { icon: Slash, title: "Write without friction", text: "Type / to insert anything. Use Markdown, check things off, and link notes with [[double brackets]]." },
  { icon: Palette, title: "Make it yours", text: "Pick an atmosphere and an accent. You can change both anytime." },
];

export function Onboarding() {
  const ready = useData((s) => s.ready);
  const done = useData((s) => s.settings.onboarded);
  const s = useData((x) => x.settings);
  const set = useData((x) => x.setSettings);
  const [i, setI] = useState(0);
  const finish = () => { haptic("success"); set({ onboarded: true }); };
  const step = STEPS[i];
  const mode = resolveMode(s.appearance);
  return createPortal(
    <AnimatePresence>
      {ready && !done && (
        <motion.div className="page-bg fixed inset-0 z-[100] flex flex-col" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }} role="dialog" aria-label="Welcome">
          <div className="flex justify-end px-4" style={{ paddingTop: "calc(var(--sat) + 8px)" }}>
            <button onClick={finish} className="h-11 rounded-full px-4 text-sub font-medium text-ink-2 hover:text-ink">Skip</button>
          </div>
          <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col items-center justify-center px-8 pb-6">
            <AnimatePresence mode="wait">
              <motion.div key={i} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28 }} className="flex flex-col items-center text-center">
                <div className="relative mb-8 grid h-36 w-44 place-items-center">
                  <Glass depth={1} variant="clear" className="absolute -left-2 top-3 grid size-14 -rotate-6 place-items-center rounded-r4 text-ink-2"><Icon icon={FileText} size={22} /></Glass>
                  <Glass depth={1} variant="clear" className="absolute -right-2 bottom-2 grid size-14 rotate-6 place-items-center rounded-r4 text-ink-2"><Icon icon={ListChecks} size={22} /></Glass>
                  <MGlass depth={3} lens className="relative grid size-24 place-items-center rounded-full text-accent" animate={{ y: [0, -4, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}>
                    <Icon icon={step.icon} size={38} strokeWidth={1.5} />
                  </MGlass>
                </div>
                <h1 className="text-largetitle font-bold tracking-tight text-ink">{step.title}</h1>
                <p className="mt-2 text-body text-ink-2">{step.text}</p>
                {i === 2 && (
                  <div className="mt-6 w-full">
                    <div className="mb-4 flex justify-center gap-2.5" role="radiogroup" aria-label="Theme">
                      {THEMES.map((t) => {
                        const v = themeVars(t.id, mode, s.accentId);
                        const on = t.id === s.themeId;
                        return (
                          <button key={t.id} role="radio" aria-checked={on} aria-label={t.name} onClick={() => { haptic("light"); set({ themeId: t.id }); }} className="grid size-8 place-items-center">
                            <motion.span animate={{ scale: on ? 1.15 : 1 }} transition={SPRING.ui} className={cn("block size-6 rounded-full shadow-[0_0_0_0.5px_var(--sep)]", on && "ring-2 ring-accent ring-offset-2 ring-offset-transparent")} style={{ background: `linear-gradient(135deg, ${v["--bg"]} 40%, ${t.tint})` }} />
                          </button>
                        );
                      })}
                    </div>
                    <Segmented className="mb-3 w-full" label="Appearance" value={s.appearance} onChange={(v) => set({ appearance: v })} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]} />
                    <AccentRow />
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="mx-auto flex w-full max-w-[420px] flex-col items-center gap-4 px-8" style={{ paddingBottom: "max(var(--sab), 24px)" }}>
            <div className="flex gap-2" aria-hidden>
              {STEPS.map((_, k) => <motion.span key={k} animate={{ width: k === i ? 20 : 7, opacity: k === i ? 1 : 0.4 }} transition={SPRING.ui} className="h-[7px] rounded-full bg-ink" />)}
            </div>
            <GlassButton variant="tinted" size="lg" block onClick={() => (i < STEPS.length - 1 ? setI(i + 1) : finish())}>{i < STEPS.length - 1 ? "Continue" : "Start Writing"}</GlassButton>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
