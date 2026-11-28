import type { ReactNode } from "react";
import { cn } from "@/utils/cn";
import { Glass } from "@/components/ui/Glass";

/** Floating glass cluster for bar buttons (44pt targets, glass-2). */
export function BarGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Glass depth={2} lens className={cn("pointer-events-auto flex h-11 items-center rounded-full", className)}>
      {children}
    </Glass>
  );
}

/** 44pt navigation bar: transparent, glass button clusters float above a scroll-edge fade. */
export function NavBar({ title, leading, trailing, showTitle = true, className }: { title?: ReactNode; leading?: ReactNode; trailing?: ReactNode; showTitle?: boolean; className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3", className)} style={{ paddingTop: "var(--sat)", height: "calc(var(--sat) + 44px)", paddingLeft: "max(12px, var(--sal))", paddingRight: "max(12px, var(--sar))" }}>
      <div className="pointer-events-none flex min-w-11 justify-start">{leading}</div>
      <div
        className={cn("pointer-events-none min-w-0 flex-1 truncate text-center text-callout font-semibold text-ink transition-opacity duration-200", showTitle ? "opacity-100" : "opacity-0")}
        aria-hidden={!showTitle}
      >
        {title}
      </div>
      <div className="pointer-events-none flex min-w-11 justify-end">{trailing}</div>
    </div>
  );
}
