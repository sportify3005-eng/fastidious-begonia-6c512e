import { useEffect } from "react";
import { lensSupported } from "./Lens";

/** Slow-drifting, single-hue-family blobs + fine grain: depth for glass to refract. */
export function Ambient() {
  return (
    <div className="ambient" aria-hidden>
      <i className="amb-a" />
      <i className="amb-b" />
      <i className="amb-c" />
      <div className="grain" />
    </div>
  );
}

/** Specular highlight shifts subtly with pointer, scroll and device tilt. Also flags lens support. */
export function useGlassRuntime() {
  useEffect(() => {
    const root = document.documentElement;
    if (lensSupported()) root.classList.add("lens");
    let px = 0, sc = 0, tilt = 0, raf = 0;
    const paint = () => {
      raf = 0;
      if (root.classList.contains("rm")) { root.style.setProperty("--spec-x", "32%"); return; }
      const x = Math.max(12, Math.min(88, 32 + px * 26 + sc + tilt * 30));
      root.style.setProperty("--spec-x", `${x.toFixed(1)}%`);
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const move = (e: PointerEvent) => { px = e.clientX / window.innerWidth - 0.5; req(); };
    const scroll = (e: Event) => {
      const t = e.target as HTMLElement;
      if (t && typeof t.scrollTop === "number") { sc = ((t.scrollTop / 40) % 20) - 10; req(); }
    };
    const orient = (e: DeviceOrientationEvent) => { if (e.gamma != null) { tilt = Math.max(-1, Math.min(1, e.gamma / 45)); req(); } };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", scroll, { capture: true, passive: true });
    window.addEventListener("deviceorientation", orient, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("deviceorientation", orient);
    };
  }, []);
}
