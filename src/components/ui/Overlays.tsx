import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "@/utils/cn";
import { SPRING } from "@/design/tokens";
import { useUI } from "@/store/ui";
import { haptic } from "@/lib/haptics";
import { MGlass, GlassButton } from "./Glass";
import { Icon } from "./Icon";

/** Popover / context menu (glass-3) — one host for the whole app. */
export function MenuHost() {
  const menu = useUI((s) => s.menu);
  const close = useUI((s) => s.closeMenu);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0, ox: "0%", oy: "0%" });

  useLayoutEffect(() => {
    if (!menu || !ref.current) return;
    const w = ref.current.offsetWidth, h = ref.current.offsetHeight;
    const vw = window.innerWidth, vh = window.innerHeight;
    let x = menu.align === "right" ? menu.x - w : menu.x;
    let y = menu.y;
    let oy = "0%";
    if (y + h > vh - 12) { y = Math.max(12, menu.y - h); oy = "100%"; }
    x = Math.min(Math.max(12, x), vw - w - 12);
    setPos({ x, y, ox: `${Math.round(((menu.x - x) / w) * 100)}%`, oy });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), close());
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [menu, close]);

  return createPortal(
    <AnimatePresence>
      {menu && (
        <div className="fixed inset-0 z-[80]" onPointerDown={close} onContextMenu={(e) => { e.preventDefault(); close(); }}>
          <MGlass
            ref={ref}
            depth={3}
            lens
            role="menu"
            onPointerDown={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }}
            transition={SPRING.ui}
            style={{ position: "absolute", left: pos.x, top: pos.y, transformOrigin: `${pos.ox} ${pos.oy}` }}
            className="min-w-[216px] max-w-[300px] rounded-r3 p-1.5"
          >
            {menu.items.map((it, i) =>
              it.separator ? (
                <div key={i} className="mx-2 my-1 h-px bg-sep" />
              ) : it.header ? (
                <div key={i} className="px-3 pb-1 pt-2 text-foot font-medium uppercase tracking-wide text-ink-3">{it.header}</div>
              ) : (
                <button
                  key={i}
                  role="menuitem"
                  disabled={it.disabled}
                  onClick={() => { haptic("light"); close(); it.onSelect?.(); }}
                  className={cn(
                    "flex min-h-11 w-full items-center gap-3 rounded-r2 px-3 text-left text-body transition-colors hover:bg-hover active:bg-sel disabled:opacity-40 [@media(pointer:fine)]:min-h-9 [@media(pointer:fine)]:text-callout",
                    it.destructive ? "text-danger" : "text-ink"
                  )}
                >
                  <span className="flex-1 truncate">{it.label}</span>
                  {it.hint && <span className="text-foot text-ink-3">{it.hint}</span>}
                  {it.checked && <Icon icon={Check} size={16} className="text-accent" />}
                  {it.icon && <span className={cn("shrink-0", it.destructive ? "text-danger" : "text-ink-2")}>{it.icon}</span>}
                </button>
              )
            )}
          </MGlass>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function ToastHost() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismissToast);
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[95] flex flex-col items-center gap-2 px-4" style={{ paddingTop: "calc(var(--sat) + 8px)" }} role="status" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <MGlass
            key={t.id}
            depth={2}
            lens
            layout
            initial={{ opacity: 0, y: -24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.94 }}
            transition={SPRING.ui}
            className="pointer-events-auto flex h-11 max-w-[min(420px,100%)] items-center gap-3 rounded-full pl-4 pr-2 text-sub text-ink"
          >
            <span className="truncate">{t.text}</span>
            {t.actionLabel && (
              <button onClick={() => { t.onAction?.(); dismiss(t.id); }} className="h-8 shrink-0 rounded-full px-3 text-sub font-semibold text-accent hover:bg-hover">
                {t.actionLabel}
              </button>
            )}
            {!t.actionLabel && <span className="w-1" />}
          </MGlass>
        ))}
      </AnimatePresence>
    </div>,
    document.body
  );
}

export function ConfirmHost() {
  const req = useUI((s) => s.confirmReq);
  const done = (ok: boolean) => {
    if (!req) return;
    req.resolve(ok);
    useUI.setState({ confirmReq: null });
  };
  useEffect(() => {
    if (!req) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), done(false));
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  });
  return createPortal(
    <AnimatePresence>
      {req && (
        <div className="fixed inset-0 z-[90] grid place-items-center p-6">
          <motion.div className="absolute inset-0 bg-black/30 dark:bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => done(false)} />
          <MGlass
            depth={3}
            lens
            role="alertdialog"
            aria-label={req.title}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={SPRING.ui}
            className="relative w-full max-w-[300px] rounded-r5 p-4"
          >
            <h2 className="px-2 pt-2 text-center text-callout font-semibold text-ink">{req.title}</h2>
            {req.message && <p className="px-2 pt-1 text-center text-sub text-ink-2">{req.message}</p>}
            <div className="mt-4 flex flex-col gap-2">
              <GlassButton size="lg" block variant={req.destructive ? "danger" : "tinted"} onClick={() => done(true)} className={req.destructive ? "!bg-danger-soft font-semibold" : "font-semibold"}>
                {req.confirmLabel}
              </GlassButton>
              <GlassButton size="lg" block variant="clear" onClick={() => done(false)}>Cancel</GlassButton>
            </div>
          </MGlass>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
