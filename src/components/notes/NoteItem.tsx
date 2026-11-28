import { memo, useRef, type ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { Archive, ArchiveRestore, Bell, Check, Heart, Lock, Pin, PinOff, RotateCcw, Trash2 } from "lucide-react";
import type { Note, Rect } from "@/types";
import { cn } from "@/utils/cn";
import { SPRING } from "@/design/tokens";
import { softBg, softVar } from "@/design/theme";
import { useData } from "@/store/data";
import { useUI } from "@/store/ui";
import { checklistProgress, displayTitle, snippet, splitHits, excerpt } from "@/lib/text";
import { daysLeft, relativeDate } from "@/lib/format";
import { archiveNotes, noteMenu, togglePin, trashNotes, restoreFromTrash, deleteForeverConfirm } from "@/lib/actions";
import { haptic } from "@/lib/haptics";
import { Icon, folderIcon } from "@/components/ui/Icon";

export function useLongPress(onLong: (x: number, y: number) => void, ms = 460) {
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = useRef({ x: 0, y: 0 });
  const fired = useRef(false);
  const clear = () => { clearTimeout(t.current); };
  return {
    fired,
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === "mouse") return;
        fired.current = false;
        start.current = { x: e.clientX, y: e.clientY };
        clear();
        t.current = setTimeout(() => { fired.current = true; haptic("medium"); onLong(start.current.x, start.current.y); }, ms);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) clear();
      },
      onPointerUp: clear,
      onPointerCancel: clear,
      onPointerLeave: clear,
    },
  };
}

export function Ring({ done, total, size = 14 }: { done: number; total: number; size?: number }) {
  const r = (size - 3) / 2, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sep)" strokeWidth="2" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - (total ? done / total : 0))} style={{ transition: "stroke-dashoffset .4s var(--ease-spring)" }} />
    </svg>
  );
}

export function Hits({ text, terms }: { text: string; terms?: string[] }) {
  if (!terms?.length) return <>{text}</>;
  return <>{splitHits(text, terms).map((p, i) => (p.hit ? <mark key={i} className="hit">{p.t}</mark> : <span key={i}>{p.t}</span>))}</>;
}

export interface ItemProps {
  note: Note;
  selecting?: boolean;
  selected?: boolean;
  active?: boolean;
  terms?: string[];
  onOpen: (rect: Rect | null) => void;
  onToggle?: () => void;
  onMenu: (x: number, y: number) => void;
  onSelectMode?: () => void;
}

const rectOf = (el: HTMLElement | null, r = 16): Rect | null => {
  if (!el) return null;
  const b = el.getBoundingClientRect();
  return { x: b.left, y: b.top, w: b.width, h: b.height, r };
};

function useNoteView(note: Note) {
  const folder = useData((s) => (note.folderId ? s.folders.find((f) => f.id === note.folderId) : undefined));
  const hide = useData((s) => s.settings.hideLockedPreviews);
  const trashDays = useData((s) => s.settings.trashDays);
  const prog = note.html.length < 400000 && note.html.includes("taskItem") ? checklistProgress(note.html) : { done: 0, total: 0 };
  const preview = note.locked && hide ? "Locked note" : snippet(note);
  return { folder, prog, preview, trashDays };
}

const pointerFine = () => matchMedia("(pointer: fine)").matches;
const dragProps = (note: Note) =>
  pointerFine()
    ? { draggable: true, onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData("application/x-note-id", note.id); e.dataTransfer.effectAllowed = "move"; } }
    : {};

function MetaIcons({ note }: { note: Note }) {
  return (
    <span className="flex items-center gap-1.5 text-ink-3">
      {note.reminderAt && <Icon icon={Bell} size={13} />}
      {note.locked && <Icon icon={Lock} size={13} />}
      {note.favorite && <Icon icon={Heart} size={13} className="text-[var(--c-red)]" />}
      {note.pinned && <Icon icon={Pin} size={13} />}
    </span>
  );
}

function Tint({ color }: { color: string | null }) {
  if (!color) return null;
  return <span aria-hidden className="pointer-events-none absolute inset-0 -z-[1] rounded-[inherit]" style={{ background: `linear-gradient(120deg, ${softBg(color)}, transparent 75%)` }} />;
}

/* ───────── Swipe actions (touch) ───────── */
function SwipeRow({ enabled, lead, trail, children }: { enabled: boolean; lead?: ReactNode; trail?: ReactNode; children: (close: () => void, tapGuard: { current: boolean }) => ReactNode }) {
  const x = useMotionValue(0);
  const guard = useRef(false);
  const W = 156, L = 76;
  const op = useTransform(x, (v) => Math.min(1, Math.abs(v) / 36));
  const close = () => animate(x, 0, SPRING.ui);
  if (!enabled) return <>{children(() => {}, guard)}</>;
  return (
    <div className="relative">
      <motion.div style={{ opacity: op }} className="absolute inset-y-0 left-0 flex items-stretch gap-2" aria-hidden={false}>{lead}</motion.div>
      <motion.div style={{ opacity: op }} className="absolute inset-y-0 right-0 flex items-stretch gap-2">{trail}</motion.div>
      <motion.div
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -W, right: lead ? L : 0 }}
        dragElastic={0.14}
        onDragStart={() => (guard.current = true)}
        onDragEnd={() => {
          const v = x.get();
          animate(x, v < -W / 2 ? -W : v > L / 2 ? L : 0, SPRING.ui);
          if (Math.abs(v) > 20) haptic("light");
          setTimeout(() => (guard.current = false), 60);
        }}
        className="relative"
      >
        {children(close, guard)}
      </motion.div>
    </div>
  );
}

const SwipeBtn = ({ icon, label, onClick, tone }: { icon: typeof Archive; label: string; onClick: () => void; tone?: "danger" | "accent" | "plain" }) => (
  <button
    aria-label={label}
    onClick={onClick}
    className={cn("glass glass-1 glass-press flex w-[72px] flex-col items-center justify-center gap-1 rounded-r3 text-cap font-medium", tone === "danger" ? "text-danger" : tone === "accent" ? "glass-tinted" : "text-ink")}
  >
    <Icon icon={icon} size={19} />
    {label}
  </button>
);

/* ───────── List row ───────── */
export const NoteRow = memo(function NoteRow({ note, selecting, selected, active, terms, onOpen, onToggle, onMenu, compact }: ItemProps & { compact?: boolean }) {
  const { folder, prog, preview, trashDays } = useNoteView(note);
  const ref = useRef<HTMLDivElement>(null);
  const coarse = !pointerFine();
  const lp = useLongPress((x, y) => !selecting && onMenu(x, y));
  const inTrash = !!note.trashedAt;
  const title = displayTitle(note);
  const lead = !inTrash && !note.archived ? <SwipeBtn icon={note.pinned ? PinOff : Pin} label={note.pinned ? "Unpin" : "Pin"} tone="accent" onClick={() => togglePin(note)} /> : undefined;
  const trail = inTrash ? (
    <>
      <SwipeBtn icon={RotateCcw} label="Restore" onClick={() => restoreFromTrash([note.id])} />
      <SwipeBtn icon={Trash2} label="Delete" tone="danger" onClick={() => deleteForeverConfirm([note.id])} />
    </>
  ) : (
    <>
      <SwipeBtn icon={note.archived ? ArchiveRestore : Archive} label={note.archived ? "Restore" : "Archive"} onClick={() => archiveNotes([note.id], !note.archived)} />
      <SwipeBtn icon={Trash2} label="Delete" tone="danger" onClick={() => trashNotes([note.id])} />
    </>
  );
  return (
    <div className="px-4 pb-2" style={{ contentVisibility: "auto" }}>
      <SwipeRow enabled={coarse && !selecting} lead={lead} trail={trail}>
        {(close, guard) => (
          <div
            ref={ref}
            role="button"
            tabIndex={0}
            data-note-row
            {...lp.handlers}
            {...dragProps(note)}
            onClick={() => {
              if (guard.current || lp.fired.current) { lp.fired.current = false; return; }
              if (selecting) onToggle?.();
              else onOpen(rectOf(ref.current));
              close();
            }}
            onKeyDown={(e) => { if (e.key === "Enter") onOpen(rectOf(ref.current)); if (e.key === " ") { e.preventDefault(); onToggle?.(); } }}
            onContextMenu={(e) => { e.preventDefault(); onMenu(e.clientX, e.clientY); }}
            className={cn(
              "glass glass-lite glass-1 glass-press flex w-full items-start gap-3 rounded-r3 px-4 text-left",
              compact ? "py-2.5" : "py-[calc(12px*var(--density))]",
              active && "!bg-[var(--glass-fill-strong)] ring-1 ring-accent/50"
            )}
          >
            <Tint color={note.color} />
            {selecting && (
              <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", selected ? "bg-accent-fill text-accent-fg" : "shadow-[inset_0_0_0_1.5px_var(--ink-3)]")}>
                {selected && <Icon icon={Check} size={13} strokeWidth={3} />}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="min-w-0 flex-1 truncate text-body font-semibold leading-snug text-ink"><Hits text={title} terms={terms} /></h3>
                {compact && <MetaIcons note={note} />}
                <time className="shrink-0 text-foot text-ink-3 tnum">{inTrash ? `${daysLeft(note.trashedAt!, trashDays || 30)}d left` : relativeDate(note.updatedAt)}</time>
              </div>
              {!compact && (
                <>
                  <p className={cn("mt-0.5 line-clamp-2 text-sub text-ink-2", note.locked && "italic")}>
                    <Hits text={terms?.length && !note.locked ? excerpt(note.text, terms, 150) : preview} terms={note.locked ? undefined : terms} />
                  </p>
                  {(folder || prog.total > 0 || note.pinned || note.favorite || note.locked || note.reminderAt) && (
                    <div className="mt-2 flex items-center gap-3 text-foot text-ink-3">
                      {folder && (
                        <span className="flex min-w-0 items-center gap-1.5">
                          <Icon icon={folderIcon(folder.icon)} size={13} className="" />
                          <span className="truncate" style={{ color: softVar(folder.color) }}>{folder.name}</span>
                        </span>
                      )}
                      {prog.total > 0 && (
                        <span className="flex items-center gap-1.5 tnum"><Ring done={prog.done} total={prog.total} />{prog.done}/{prog.total}</span>
                      )}
                      <span className="ml-auto"><MetaIcons note={note} /></span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </SwipeRow>
    </div>
  );
});

/* ───────── Grid card ───────── */
export const NoteGridCard = memo(function NoteGridCard({ note, selecting, selected, active, terms, onOpen, onToggle, onMenu }: ItemProps) {
  const { prog, preview } = useNoteView(note);
  const ref = useRef<HTMLDivElement>(null);
  const lp = useLongPress((x, y) => !selecting && onMenu(x, y));
  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      {...lp.handlers}
      {...dragProps(note)}
      onClick={() => { if (lp.fired.current) { lp.fired.current = false; return; } selecting ? onToggle?.() : onOpen(rectOf(ref.current, 20)); }}
      onKeyDown={(e) => e.key === "Enter" && onOpen(rectOf(ref.current, 20))}
      onContextMenu={(e) => { e.preventDefault(); onMenu(e.clientX, e.clientY); }}
      className={cn("glass glass-lite glass-1 glass-press flex h-[148px] flex-col rounded-r4 p-3.5 text-left", active && "ring-1 ring-accent/50", selected && "ring-2 ring-accent")}
    >
      <Tint color={note.color} />
      <div className="flex items-start gap-2">
        <h3 className="line-clamp-2 min-w-0 flex-1 text-callout font-semibold leading-snug text-ink"><Hits text={displayTitle(note)} terms={terms} /></h3>
        {selecting && (
          <span className={cn("grid size-5 shrink-0 place-items-center rounded-full", selected ? "bg-accent-fill text-accent-fg" : "shadow-[inset_0_0_0_1.5px_var(--ink-3)]")}>{selected && <Icon icon={Check} size={13} strokeWidth={3} />}</span>
        )}
      </div>
      <p className={cn("mt-1 line-clamp-3 text-foot text-ink-2", note.locked && "italic")}>{preview}</p>
      <div className="mt-auto flex items-center gap-2 pt-2 text-cap text-ink-3">
        <time className="tnum">{relativeDate(note.updatedAt)}</time>
        {prog.total > 0 && <span className="flex items-center gap-1 tnum"><Ring done={prog.done} total={prog.total} size={12} />{prog.done}/{prog.total}</span>}
        <span className="ml-auto"><MetaIcons note={note} /></span>
      </div>
    </div>
  );
});

/* ───────── Pinned card (lighter glass, horizontal scroller) ───────── */
export const PinnedCard = memo(function PinnedCard({ note, onOpen, onMenu, active }: Pick<ItemProps, "note" | "onOpen" | "onMenu" | "active">) {
  const ref = useRef<HTMLDivElement>(null);
  const { prog, preview } = useNoteView(note);
  const lp = useLongPress((x, y) => onMenu(x, y));
  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      {...lp.handlers}
      {...dragProps(note)}
      onClick={() => { if (lp.fired.current) { lp.fired.current = false; return; } onOpen(rectOf(ref.current, 20)); }}
      onKeyDown={(e) => e.key === "Enter" && onOpen(rectOf(ref.current, 20))}
      onContextMenu={(e) => { e.preventDefault(); onMenu(e.clientX, e.clientY); }}
      className={cn("glass glass-1 glass-clear glass-press flex h-[112px] w-[168px] shrink-0 snap-start flex-col rounded-r4 p-3.5 text-left", active && "ring-1 ring-accent/50")}
    >
      <Tint color={note.color} />
      <Icon icon={Pin} size={13} className="text-ink-3" />
      <h3 className="mt-1.5 line-clamp-2 text-callout font-semibold leading-snug text-ink">{displayTitle(note)}</h3>
      <div className="mt-auto flex items-center gap-1.5 text-cap text-ink-3 tnum">
        {prog.total > 0 ? <><Ring done={prog.done} total={prog.total} size={12} />{prog.done}/{prog.total}</> : <span className="truncate">{note.locked ? "Locked" : preview.slice(0, 18)}</span>}
      </div>
    </div>
  );
});

export const menuFor = (note: Note, x: number, y: number, onSelectMode?: () => void) =>
  useUI.getState().openMenu(x, y, noteMenu(note, { select: onSelectMode }));
