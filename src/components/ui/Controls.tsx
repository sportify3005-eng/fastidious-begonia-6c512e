import { useId, type ReactNode, type InputHTMLAttributes } from "react";
import { motion } from "framer-motion";
import { ChevronRight, Search, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";
import { SPRING } from "@/design/tokens";
import { haptic } from "@/lib/haptics";
import { Icon } from "./Icon";
import { Glass, GlassButton } from "./Glass";

/* Segmented control — glass track, sliding glass thumb (spring) */
export function Segmented<T extends string>({ options, value, onChange, className, label }: {
  options: { value: T; label: ReactNode; icon?: LucideIcon; aria?: string }[]; value: T; onChange: (v: T) => void; className?: string; label?: string;
}) {
  const id = useId();
  return (
    <Glass depth={1} variant="clear" role="radiogroup" aria-label={label} className={cn("inline-flex h-9 items-center gap-0.5 rounded-full p-[3px]", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={on}
            aria-label={o.aria}
            onClick={() => { haptic("light"); onChange(o.value); }}
            className={cn("relative flex h-[30px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sub font-medium transition-colors", on ? "text-ink" : "text-ink-2")}
          >
            {on && <motion.span layoutId={`seg-${id}`} transition={SPRING.ui} className="thumb absolute inset-0 rounded-full" />}
            <span className="relative flex items-center gap-1.5 truncate">
              {o.icon && <Icon icon={o.icon} size={16} />}
              {o.label}
            </span>
          </button>
        );
      })}
    </Glass>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => { haptic("light"); onChange(!checked); }}
      className="relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full"
    >
      <span className={cn("glass glass-1 glass-clear absolute inset-0 rounded-full", checked && "glass-tinted")} />
      <motion.span
        animate={{ x: checked ? 22 : 2 }}
        transition={SPRING.ui}
        className="relative block size-[27px] rounded-full bg-white shadow-[0_0_0_0.5px_rgba(0,0,0,0.1),0_2px_5px_rgba(0,0,0,0.22),0_5px_10px_-3px_rgba(0,0,0,0.18)]"
      />
    </button>
  );
}

export function Slider({ value, min, max, step = 1, onChange, label }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; label: string }) {
  const p = ((value - min) / (max - min)) * 100;
  return (
    <input
      type="range" aria-label={label} className="glass-range" min={min} max={max} step={step} value={value}
      style={{ ["--p" as string]: `${p}%` }}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

export function Chip({ active, onClick, icon, children, dot, className, ...rest }: { active?: boolean; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void; icon?: LucideIcon; children: ReactNode; dot?: string; className?: string } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  return (
    <motion.button
      type="button" whileTap={{ scale: 0.96 }} transition={SPRING.press}
      onClick={(e) => { haptic("light"); onClick?.(e); }}
      aria-pressed={active}
      className={cn("glass glass-1 glass-press inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sub font-medium whitespace-nowrap", active ? "glass-tinted" : "text-ink", className)}
      {...(rest as object)}
    >
      {dot && <span className="size-2 rounded-full" style={{ background: dot }} />}
      {icon && <Icon icon={icon} size={15} />}
      {children}
    </motion.button>
  );
}

export function SearchField({ value, onChange, placeholder = "Search", autoFocus, onFocus, className, inputRef, ...rest }: {
  value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean; onFocus?: () => void; className?: string; inputRef?: React.Ref<HTMLInputElement>;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <Glass depth={1} className={cn("flex h-10 items-center gap-2 rounded-full px-3.5", className)}>
      <Icon icon={Search} size={17} className="text-ink-3" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        autoFocus={autoFocus}
        onFocus={onFocus}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        enterKeyHint="search"
        autoCorrect="off"
        autoCapitalize="off"
        className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-3"
        {...rest}
      />
      {value && (
        <button aria-label="Clear search" onClick={() => onChange("")} className="grid size-5 place-items-center rounded-full bg-ink-3 text-surface">
          <Icon icon={X} size={12} strokeWidth={2.5} />
        </button>
      )}
    </Glass>
  );
}

/* Inset grouped section — soft glass */
export function Group({ title, footer, children, className }: { title?: string; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("mb-6", className)}>
      {title && <h3 className="px-4 pb-1.5 text-foot font-medium uppercase tracking-wide text-ink-3">{title}</h3>}
      <Glass depth={1} className="rounded-r4 overflow-hidden [&>*+*]:shadow-[inset_0_0.5px_0_var(--sep)]">{children}</Glass>
      {footer && <p className="px-4 pt-1.5 text-foot text-ink-3">{footer}</p>}
    </section>
  );
}

export function Row({ icon, iconColor, label, sub, value, chevron, onClick, right, destructive, disabled, className, children }: {
  icon?: LucideIcon; iconColor?: string; label?: ReactNode; sub?: ReactNode; value?: ReactNode; chevron?: boolean; onClick?: () => void; right?: ReactNode; destructive?: boolean; disabled?: boolean; className?: string; children?: ReactNode;
}) {
  const inner = (
    <>
      {icon && (
        <span className="grid size-7 shrink-0 place-items-center rounded-r1" style={{ background: `var(--c-${iconColor ?? "slate"}-soft)`, color: `var(--c-${iconColor ?? "slate"})` }}>
          <Icon icon={icon} size={16} />
        </span>
      )}
      {children ?? (
        <span className="min-w-0 flex-1 text-left">
          <span className={cn("block truncate text-body", destructive ? "text-danger" : "text-ink")}>{label}</span>
          {sub && <span className="block truncate text-foot text-ink-3">{sub}</span>}
        </span>
      )}
      {value !== undefined && <span className="max-w-[45%] truncate text-sub text-ink-2 tnum">{value}</span>}
      {right}
      {chevron && <Icon icon={ChevronRight} size={16} className="text-ink-3" />}
    </>
  );
  const cls = cn("flex min-h-11 w-full items-center gap-3 px-4 py-[calc(8px*var(--density))]", className);
  if (onClick)
    return (
      <button disabled={disabled} onClick={() => { haptic("light"); onClick(); }} className={cn(cls, "text-left transition-colors hover:bg-hover active:bg-sel disabled:opacity-40")}>
        {inner}
      </button>
    );
  return <div className={cls}>{inner}</div>;
}

export function EmptyState({ icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="mx-auto flex max-w-[280px] flex-col items-center px-6 py-14 text-center">
      <Glass depth={1} className="mb-4 grid size-14 place-items-center rounded-full text-ink-2">
        <Icon icon={icon} size={24} />
      </Glass>
      <h3 className="text-title font-semibold text-ink">{title}</h3>
      {text && <p className="mt-1 text-sub text-ink-2">{text}</p>}
      {action && <GlassButton className="mt-4" variant="tinted" onClick={action.onClick}>{action.label}</GlassButton>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-4 pb-2 pt-5">
      <h2 className="text-title font-semibold tracking-tight text-ink">{children}</h2>
      {action}
    </div>
  );
}
