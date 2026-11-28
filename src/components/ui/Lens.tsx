import { create } from "zustand";

/**
 * Edge lensing: a displacement map (rounded-rect signed-distance field) is rendered per element size
 * and referenced from backdrop-filter: url(#…). Chromium renders it; other engines fall back to blur only.
 */
interface LensFilter { id: string; w: number; h: number; url: string }
export const useLensStore = create<{ filters: LensFilter[] }>(() => ({ filters: [] }));

const cache = new Map<string, string>();
export const LENS_SCALE = 20;

export const lensSupported = () => {
  const ua = navigator.userAgent;
  return /Chrome\//.test(ua) && !/Firefox|Mobile Safari.*Version\//.test(ua) && typeof CSS !== "undefined" && CSS.supports("backdrop-filter", "blur(1px)");
};

function makeMap(w: number, h: number, r: number): string {
  const scale = w * h > 160000 ? 0.5 : 1;
  const W = Math.max(2, Math.round(w * scale)), H = Math.max(2, Math.round(h * scale));
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const rr = Math.min(r * scale, W / 2, H / 2);
  const band = Math.max(5, Math.min(Math.min(W, H) * 0.34, 16 * scale + 2));
  const hx = W / 2, hy = H / 2;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = x + 0.5 - hx, py = y + 0.5 - hy;
      const qx = Math.abs(px) - (hx - rr), qy = Math.abs(py) - (hy - rr);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
      const sd = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - rr; // negative inside
      const d = -sd;
      let nx = 0, ny = 0, m = 0;
      if (d < band) {
        const t = 1 - Math.max(d, 0) / band;
        m = t * t * t;
        if (ox > 0 && oy > 0) { const l = Math.hypot(ox, oy) || 1; nx = (ox / l) * Math.sign(px); ny = (oy / l) * Math.sign(py); }
        else if (qx > qy) nx = Math.sign(px);
        else ny = Math.sign(py);
      }
      const i = (y * W + x) * 4;
      img.data[i] = 128 + nx * m * 127;
      img.data[i + 1] = 128 + ny * m * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

export function ensureLens(w: number, h: number, r: number): string {
  w = Math.max(16, Math.round(w / 4) * 4);
  h = Math.max(16, Math.round(h / 4) * 4);
  r = Math.round(Math.min(r, w / 2, h / 2));
  const key = `${w}x${h}x${r}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const id = `lens-${key}`;
  cache.set(key, id);
  const url = makeMap(w, h, r);
  useLensStore.setState((s) => ({ filters: [...s.filters.slice(-60), { id, w, h, url }] }));
  return id;
}

export function LensDefs() {
  const filters = useLensStore((s) => s.filters);
  return (
    <svg width="0" height="0" style={{ position: "absolute", pointerEvents: "none" }} aria-hidden>
      <defs>
        {filters.map((f) => (
          <filter key={f.id} id={f.id} x="0" y="0" width={f.w} height={f.h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={f.url} x="0" y="0" width={f.w} height={f.h} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={LENS_SCALE} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        ))}
      </defs>
    </svg>
  );
}
