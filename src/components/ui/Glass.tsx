import { forwardRef, useEffect, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { Plus } from "lucide-react";
import { cn } from "@/utils/cn";
import { SPRING } from "@/design/tokens";
import { haptic } from "@/lib/haptics";
import { ensureLens } from "./Lens";
import { Icon } from "./Icon";

export interface GlassProps extends HTMLAttributes<HTMLDivElement> {
  depth?: 1 | 2 | 3;
  variant?: "regular" | "clear" | "tinted";
  lens?: boolean;
  press?: boolean;
}

/** The Liquid Glass surface. depth: 1 controls/cards · 2 bars · 3 sheets/menus. */
export const Glass = forwardRef<HTMLDivElement, GlassProps>(function Glass(
  { depth = 1, variant = "regular", lens, press, className, children, ...rest },
  fwd
) {
  const local = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = local.current;
    if (!lens || !el || !document.documentElement.classList.contains("lens")) return;
    let raf = 0;
    const apply = () => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20;
      el.style.setProperty("--lens", `url(#${ensureLens(el.offsetWidth, el.offsetHeight, rad)})`);
      el.setAttribute("data-lens", "");
    };
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(apply);
    });
    ro.observe(el);
    apply();
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, [lens]);
  return (
    <div
      ref={(n) => {
        local.current = n;
        if (typeof fwd === "function") fwd(n);
        else if (fwd) fwd.current = n;
      }}
      className={cn("glass", `glass-${depth}`, variant === "clear" && "glass-clear", variant === "tinted" && "glass-tinted", press && "glass-press", className)}
      {...rest}
    >
      {children}
    </div>
  );
});
export const MGlass = motion.create(Glass);

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart"> {
  icon: LucideIcon;
  label: string;
  variant?: "glass" | "plain" | "tinted" | "clear";
  size?: 32 | 36;
  active?: boolean;
  iconSize?: number;
}
/** 44×44 touch target, visually lighter (32/36pt glass disc). */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, variant = "glass", size = 36, active, iconSize = 19, className, onClick, disabled, ...rest },
  ref
) {
  return (
    <motion.button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      transition={SPRING.press}
      onClick={(e) => { haptic("light"); onClick?.(e); }}
      className={cn("tap grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-35", className)}
      {...(rest as object)}
    >
      <span
        className={cn(
          "grid place-items-center rounded-full",
          size === 36 ? "size-9" : "size-8",
          variant === "plain" ? "text-ink" : "glass glass-1 glass-press",
          variant === "clear" && "glass-clear",
          variant === "tinted" && "glass-tinted",
          variant === "glass" && !active && "text-ink",
          active && variant !== "tinted" && "text-accent"
        )}
      >
        <Icon icon={icon} size={iconSize} />
      </span>
    </motion.button>
  );
});

interface GlassButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart"> {
  variant?: "regular" | "tinted" | "clear" | "danger";
  icon?: LucideIcon;
  block?: boolean;
  size?: "md" | "lg";
  children?: ReactNode;
}
export const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(function GlassButton(
  { variant = "regular", icon, block, size = "md", className, children, onClick, ...rest },
  ref
) {
  return (
    <motion.button
      ref={ref}
      type="button"
      whileTap={{ scale: 0.97 }}
      transition={SPRING.press}
      onClick={(e) => { haptic("light"); onClick?.(e); }}
      className={cn(
        "glass glass-1 glass-press inline-flex items-center justify-center gap-2 rounded-full font-medium text-sub disabled:opacity-40",
        size === "md" ? "h-9 px-4" : "h-11 px-5 text-callout",
        block && "w-full",
        variant === "tinted" && "glass-tinted",
        variant === "clear" && "glass-clear",
        variant === "danger" && "text-danger",
        variant !== "tinted" && variant !== "danger" && "text-ink",
        className
      )}
      {...(rest as object)}
    >
      {icon && <Icon icon={icon} size={18} />}
      {children}
    </motion.button>
  );
});

export const FAB = forwardRef<HTMLButtonElement, { label: string; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void; onContextMenu?: (e: React.MouseEvent<HTMLButtonElement>) => void; onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void; onPointerUp?: () => void; className?: string }>(
  function FAB({ label, onClick, onContextMenu, onPointerDown, onPointerUp, className }, ref) {
    return (
      <motion.button
        ref={ref}
        type="button"
        aria-label={label}
        title={label}
        whileTap={{ scale: 0.95 }}
        transition={SPRING.press}
        onClick={(e) => { haptic("medium"); onClick?.(e); }}
        onContextMenu={onContextMenu}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        className={cn("glass glass-2 glass-tinted glass-press grid size-[52px] place-items-center rounded-full", className)}
        data-fab
      >
        <GlassLens />
        <Icon icon={Plus} size={24} strokeWidth={2} />
      </motion.button>
    );
  }
);

/** Marks the parent glass element for edge lensing (Chromium). */
function GlassLens() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el || !document.documentElement.classList.contains("lens")) return;
    const apply = () => {
      const rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 26;
      el.style.setProperty("--lens", `url(#${ensureLens(el.offsetWidth, el.offsetHeight, rad)})`);
      el.setAttribute("data-lens", "");
    };
    apply();
  }, []);
  return <span ref={ref} hidden />;
}
