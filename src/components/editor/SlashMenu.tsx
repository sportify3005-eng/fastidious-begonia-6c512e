import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/react";
import { CalendarDays, Code2, FileSymlink, FileUp, Heading1, Heading2, Heading3, Image as ImageIc, List, ListChecks, ListOrdered, Minus, PenLine, Quote, Table2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";
import { MGlass } from "@/components/ui/Glass";
import { Icon } from "@/components/ui/Icon";
import { SPRING } from "@/design/tokens";
import type { EditorActions } from "./EditorToolbar";

export interface SlashItem { id: string; label: string; hint: string; icon: LucideIcon; keywords: string; run: (e: Editor) => void }

export const buildSlashItems = (a: EditorActions): SlashItem[] => [
  { id: "h1", label: "Title", hint: "#", icon: Heading1, keywords: "heading h1 title", run: (e) => e.chain().focus().setHeading({ level: 1 }).run() },
  { id: "h2", label: "Heading", hint: "##", icon: Heading2, keywords: "heading h2", run: (e) => e.chain().focus().setHeading({ level: 2 }).run() },
  { id: "h3", label: "Subheading", hint: "###", icon: Heading3, keywords: "heading h3 subheading", run: (e) => e.chain().focus().setHeading({ level: 3 }).run() },
  { id: "task", label: "Checklist", hint: "[ ]", icon: ListChecks, keywords: "todo task check", run: (e) => e.chain().focus().toggleTaskList().run() },
  { id: "bullet", label: "Bulleted list", hint: "-", icon: List, keywords: "bullet unordered", run: (e) => e.chain().focus().toggleBulletList().run() },
  { id: "ordered", label: "Numbered list", hint: "1.", icon: ListOrdered, keywords: "number ordered", run: (e) => e.chain().focus().toggleOrderedList().run() },
  { id: "quote", label: "Quote", hint: ">", icon: Quote, keywords: "blockquote", run: (e) => e.chain().focus().toggleBlockquote().run() },
  { id: "code", label: "Code block", hint: "```", icon: Code2, keywords: "code pre", run: (e) => e.chain().focus().toggleCodeBlock().run() },
  { id: "hr", label: "Divider", hint: "---", icon: Minus, keywords: "rule line separator", run: (e) => e.chain().focus().setHorizontalRule().run() },
  { id: "table", label: "Table", hint: "3×3", icon: Table2, keywords: "grid", run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { id: "image", label: "Image", hint: "", icon: ImageIc, keywords: "photo picture", run: () => a.image() },
  { id: "file", label: "File", hint: "", icon: FileUp, keywords: "attachment", run: () => a.file() },
  { id: "sketch", label: "Sketch", hint: "", icon: PenLine, keywords: "draw", run: () => a.sketch() },
  { id: "link", label: "Link to note", hint: "[[", icon: FileSymlink, keywords: "wiki backlink", run: () => a.noteLink() },
  { id: "date", label: "Today’s date", hint: "", icon: CalendarDays, keywords: "date today", run: (e) => e.chain().focus().insertContent(new Date().toLocaleDateString(undefined, { dateStyle: "medium" }) + " ").run() },
];

export function filterSlash(items: SlashItem[], q: string) {
  const s = q.toLowerCase();
  return items.filter((i) => !s || i.label.toLowerCase().includes(s) || i.keywords.includes(s));
}

export function SlashMenu({ items, index, x, y, onPick, onHover }: { items: SlashItem[]; index: number; x: number; y: number; onPick: (i: SlashItem) => void; onHover: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y + 24 });
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 0;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const left = Math.max(12, Math.min(x, window.innerWidth - 252));
    const below = y + 28;
    setPos({ left, top: below + h > vh - 80 ? Math.max(60, y - h - 8) : below });
  }, [x, y, items.length]);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(`[data-i="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);
  if (!items.length) return null;
  return createPortal(
    <MGlass
      ref={ref}
      depth={3}
      lens
      initial={{ opacity: 0, scale: 0.94, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={SPRING.ui}
      onMouseDown={(e) => e.preventDefault()}
      className="scroll-y fixed z-[55] max-h-[264px] w-60 rounded-r3 p-1.5"
      style={{ left: pos.left, top: pos.top, transformOrigin: "top left" }}
      role="listbox"
      aria-label="Insert"
    >
      {items.map((it, i) => (
        <button
          key={it.id}
          data-i={i}
          role="option"
          aria-selected={i === index}
          onMouseEnter={() => onHover(i)}
          onClick={() => onPick(it)}
          className={cn("flex h-11 w-full items-center gap-3 rounded-r2 px-2.5 text-left text-callout text-ink", i === index && "bg-sel")}
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-r1 bg-accent-soft text-accent"><Icon icon={it.icon} size={16} /></span>
          <span className="flex-1 truncate">{it.label}</span>
          <span className="text-foot text-ink-3">{it.hint}</span>
        </button>
      ))}
    </MGlass>,
    document.body
  );
}
