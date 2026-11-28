import { useEffect, useRef, useSyncExternalStore } from "react";

/** Keyboard inset (px) via visualViewport — drives floating toolbars and sheets. */
function subscribe(cb: () => void) {
  const vv = window.visualViewport;
  vv?.addEventListener("resize", cb);
  vv?.addEventListener("scroll", cb);
  window.addEventListener("resize", cb);
  return () => {
    vv?.removeEventListener("resize", cb);
    vv?.removeEventListener("scroll", cb);
    window.removeEventListener("resize", cb);
  };
}
const snapshot = () => {
  const vv = window.visualViewport;
  if (!vv) return 0;
  const kb = Math.round(window.innerHeight - vv.height - vv.offsetTop);
  return kb > 80 ? kb : 0;
};
export const useKeyboard = () => useSyncExternalStore(subscribe, snapshot, () => 0);

export function useKeyboardVar() {
  const kb = useKeyboard();
  useEffect(() => {
    document.documentElement.style.setProperty("--kb", `${kb}px`);
  }, [kb]);
}

export function useDebouncedCallback<A extends unknown[]>(fn: (...a: A) => void, ms: number) {
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(fn);
  latest.current = fn;
  const pending = useRef<A | null>(null);
  const call = (...a: A) => {
    pending.current = a;
    clearTimeout(t.current);
    t.current = setTimeout(() => { pending.current = null; latest.current(...a); }, ms);
  };
  const flush = () => {
    clearTimeout(t.current);
    if (pending.current) { const a = pending.current; pending.current = null; latest.current(...a); }
  };
  useEffect(() => () => flush(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return Object.assign(call, { flush });
}

export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
export const modKey = isMac ? "⌘" : "Ctrl";
