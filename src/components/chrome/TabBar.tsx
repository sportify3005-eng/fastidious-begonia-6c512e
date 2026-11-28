import { motion } from "framer-motion";
import { Folder, NotebookText, Search, SlidersHorizontal } from "lucide-react";
import { useUI, type Tab } from "@/store/ui";
import { SPRING } from "@/design/tokens";
import { cn } from "@/utils/cn";
import { haptic } from "@/lib/haptics";
import { MGlass } from "@/components/ui/Glass";
import { Icon } from "@/components/ui/Icon";

const TABS: { id: Tab; label: string; icon: typeof Folder }[] = [
  { id: "notes", label: "Notes", icon: NotebookText },
  { id: "folders", label: "Folders", icon: Folder },
  { id: "search", label: "Search", icon: Search },
  { id: "settings", label: "Settings", icon: SlidersHorizontal },
];

/** Floating glass tab bar; a glass pill slides between tabs on a spring. */
export function TabBar() {
  const tab = useUI((s) => s.tab);
  const setTab = useUI((s) => s.setTab);
  const hidden = useUI((s) => s.selecting);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-4" style={{ paddingBottom: "max(var(--sab), 12px)" }}>
      <MGlass
        depth={2}
        lens
        role="tablist"
        animate={{ y: hidden ? 90 : 0, opacity: hidden ? 0 : 1 }}
        transition={SPRING.soft}
        className="pointer-events-auto flex h-14 w-full max-w-[360px] items-center rounded-full p-1"
      >
        {TABS.map((t) => {
          const on = t.id === tab;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={on}
              aria-label={t.label}
              onClick={() => { haptic("light"); setTab(t.id); }}
              className={cn("relative flex h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-cap font-medium transition-colors", on ? "text-accent" : "text-ink-2")}
            >
              {on && <motion.span layoutId="tab-thumb" transition={SPRING.ui} className="thumb absolute inset-0 rounded-full" />}
              <Icon icon={t.icon} size={21} className="relative" />
              <span className="relative leading-none">{t.label}</span>
            </button>
          );
        })}
      </MGlass>
    </div>
  );
}
