import { useEffect, useRef, useState } from "react";
import { Eraser, Undo2 } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { GlassButton, IconButton } from "@/components/ui/Glass";
import { cn } from "@/utils/cn";

const COLORS = ["#1c1c1e", "#3f78d0", "#cb4b4b", "#47935e", "#cf6f35", "#8a8a93"];
const WIDTHS = [2, 4, 8];
type Stroke = { color: string; w: number; pts: [number, number][] };

/** Simple sketch pad → inserts a PNG into the note. */
export function SketchSheet({ open, onClose, onInsert }: { open: boolean; onClose: () => void; onInsert: (dataUrl: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const cur = useRef<Stroke | null>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [w, setW] = useState(WIDTHS[1]);
  const [count, setCount] = useState(0);

  const draw = () => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of [...strokes.current, ...(cur.current ? [cur.current] : [])]) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.w * 2;
      ctx.beginPath();
      s.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]);
      ctx.stroke();
    }
  };

  useEffect(() => {
    if (!open) return;
    strokes.current = [];
    setCount(0);
    const t = setTimeout(draw, 60);
    return () => clearTimeout(t);
  }, [open]);

  const pos = (e: React.PointerEvent) => {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height] as [number, number];
  };

  return (
    <Sheet open={open} onClose={onClose} title="Sketch" z={70} width={640}>
      <div className="overflow-hidden rounded-r3 bg-white shadow-[inset_0_0_0_0.5px_var(--sep)]">
        <canvas
          ref={ref}
          width={1200}
          height={760}
          className="block aspect-[1200/760] w-full touch-none"
          onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); cur.current = { color, w, pts: [pos(e)] }; draw(); }}
          onPointerMove={(e) => { if (cur.current) { cur.current.pts.push(pos(e)); draw(); } }}
          onPointerUp={() => { if (cur.current) { strokes.current.push(cur.current); cur.current = null; setCount(strokes.current.length); draw(); } }}
        />
      </div>
      <div className="mt-3 flex items-center gap-2">
        {COLORS.map((c) => (
          <button key={c} aria-label={`Ink ${c}`} onClick={() => setColor(c)} className={cn("size-7 rounded-full ring-offset-2 ring-offset-transparent transition-shadow", color === c && "ring-2 ring-accent")} style={{ background: c }} />
        ))}
        <span className="mx-1 h-5 w-px bg-sep" />
        {WIDTHS.map((x) => (
          <button key={x} aria-label={`Pen size ${x}`} onClick={() => setW(x)} className={cn("grid size-8 place-items-center rounded-full", w === x && "bg-sel")}>
            <span className="rounded-full bg-ink" style={{ width: x * 2 + 2, height: x * 2 + 2 }} />
          </button>
        ))}
        <span className="flex-1" />
        <IconButton icon={Undo2} label="Undo stroke" size={32} variant="plain" disabled={!count} onClick={() => { strokes.current.pop(); setCount(strokes.current.length); draw(); }} />
        <IconButton icon={Eraser} label="Clear" size={32} variant="plain" disabled={!count} onClick={() => { strokes.current = []; setCount(0); draw(); }} />
      </div>
      <GlassButton variant="tinted" size="lg" block className="mt-3" disabled={!count} onClick={() => { onInsert(ref.current!.toDataURL("image/png")); onClose(); }}>
        Insert Sketch
      </GlassButton>
    </Sheet>
  );
}
