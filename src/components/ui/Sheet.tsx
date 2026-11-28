import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/utils/cn";
import { SPRING } from "@/design/tokens";
import { useUI } from "@/store/ui";
import { MGlass, IconButton } from "./Glass";
import { haptic } from "@/lib/haptics";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
  size?: "auto" | "large";
  width?: number;
  z?: number;
}

/** Glass-3 sheet: floats inset on phones (drag to dismiss), centered dialog on wide screens. */
export function Sheet({ open, onClose, title, leading, trailing, children, size = "auto", width = 560, z = 60 }: SheetProps) {
  const layout = useUI((s) => s.layout);
  const controls = useDragControls();
  const reduce = useReducedMotion() || document.documentElement.classList.contains("rm");
  const phone = layout === "phone";

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), onClose());
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0" style={{ zIndex: z }}>
          <motion.div
            className="absolute inset-0 bg-black/25 dark:bg-black/45"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}
            onClick={onClose}
          />
          <div className={cn("pointer-events-none absolute inset-0 flex", phone ? "items-end justify-center px-2 pb-[max(8px,var(--sab))]" : "items-center justify-center p-6")}>
            <MGlass
              depth={3}
              lens
              role="dialog"
              aria-modal="true"
              aria-label={typeof title === "string" ? title : undefined}
              className={cn("pointer-events-auto flex w-full flex-col overflow-hidden rounded-r5", phone ? (size === "large" ? "h-[calc(100dvh-var(--sat)-24px)]" : "max-h-[calc(100dvh-var(--sat)-32px)]") : cn("max-h-[min(720px,86vh)]", size === "large" && "h-[min(720px,86vh)]"))}
              style={{ maxWidth: phone ? 560 : width, bottom: phone ? "var(--kb)" : undefined, position: "relative" }}
              initial={reduce ? { opacity: 0 } : phone ? { y: "105%" } : { opacity: 0, scale: 0.94 }}
              animate={reduce ? { opacity: 1 } : phone ? { y: 0 } : { opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0 } : phone ? { y: "105%" } : { opacity: 0, scale: 0.96 }}
              transition={SPRING.soft}
              drag={phone && !reduce ? "y" : false}
              dragListener={false}
              dragControls={controls}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.04, bottom: 0.7 }}
              onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 600) { haptic("light"); onClose(); } }}
            >
              <div className="touch-none select-none" onPointerDown={(e) => phone && controls.start(e)}>
                {phone && <div className="mx-auto mt-2 h-[5px] w-9 rounded-full bg-ink-3/40" />}
                {(title || leading || trailing) && (
                  <div className="flex min-h-[52px] items-center gap-2 px-2 pb-1 pt-0.5">
                    <div className="flex min-w-[44px] justify-start">{leading}</div>
                    <h2 className="min-w-0 flex-1 truncate text-center text-callout font-semibold text-ink">{title}</h2>
                    <div className="flex min-w-[44px] justify-end">{trailing ?? <IconButton icon={X} label="Close" size={32} variant="clear" onClick={onClose} />}</div>
                  </div>
                )}
              </div>
              <div className="scroll-y min-h-0 flex-1 px-4 pb-4">{children}</div>
            </MGlass>
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
