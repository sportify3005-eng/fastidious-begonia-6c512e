import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  AArrowUp, Bold, CalendarClock, CalendarDays, Check, ChevronDown, Code, Code2, ExternalLink, FileUp, Heading1, Heading2, Heading3, Highlighter, Image as ImageIc, IndentDecrease, IndentIncrease,
  Italic, Link2, List, ListChecks, ListOrdered, Minus, PenLine, Pilcrow, Plus, Quote, Strikethrough, Table2, Trash2, Underline, Unlink, FileSymlink, TableRowsSplit, TableColumnsSplit,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";
import { SPRING } from "@/design/tokens";
import { haptic } from "@/lib/haptics";
import { useKeyboard } from "@/lib/hooks";
import { MGlass, GlassButton, Glass } from "@/components/ui/Glass";
import { Icon } from "@/components/ui/Icon";

export interface EditorActions {
  image: () => void;
  file: () => void;
  sketch: () => void;
  noteLink: () => void;
}

type Mode = "bar" | "format" | "insert" | "link" | "due";

const keep = (e: React.MouseEvent | React.PointerEvent) => e.preventDefault();

function TB({ icon, label, active, onClick, disabled, text }: { icon?: LucideIcon; label: string; active?: boolean; onClick: () => void; disabled?: boolean; text?: string }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={keep}
      onPointerDown={keep}
      whileTap={{ scale: 0.92 }}
      transition={SPRING.press}
      onClick={() => { haptic("light"); onClick(); }}
      className="grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-30"
    >
      <span className={cn("grid size-9 place-items-center rounded-full transition-colors duration-200", active ? "bg-accent-fill text-accent-fg" : "text-ink hover:bg-hover")}>
        {icon ? <Icon icon={icon} size={19} /> : <span className="text-sub font-semibold">{text}</span>}
      </span>
    </motion.button>
  );
}

function Cell({ icon, label, active, onClick, disabled }: { icon: LucideIcon; label: string; active?: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onMouseDown={keep}
      onPointerDown={keep}
      disabled={disabled}
      onClick={() => { haptic("light"); onClick(); }}
      className={cn("flex h-[60px] flex-col items-center justify-center gap-1 rounded-r2 text-cap font-medium transition-colors active:scale-95 disabled:opacity-30", active ? "bg-accent-fill text-accent-fg" : "text-ink hover:bg-hover")}
    >
      <Icon icon={icon} size={20} />
      {label}
    </button>
  );
}

export function EditorToolbar({ editor, actions }: { editor: Editor; actions: EditorActions }) {
  const [mode, setMode] = useState<Mode>("bar");
  const kb = useKeyboard();
  const [url, setUrl] = useState("");
  const st = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"), highlight: e.isActive("highlight"),
      code: e.isActive("code"), h1: e.isActive("heading", { level: 1 }), h2: e.isActive("heading", { level: 2 }), h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"), task: e.isActive("taskList"), quote: e.isActive("blockquote"), codeBlock: e.isActive("codeBlock"),
      link: e.isActive("link"), table: e.isActive("table"), due: (e.getAttributes("taskItem").due as string | null) ?? null, inTask: e.isActive("taskItem"),
      href: (e.getAttributes("link").href as string | undefined) ?? "",
    }),
  });
  const c = () => editor.chain().focus();
  const sel = editor.state.selection;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (mode === "link") setTimeout(() => inputRef.current?.focus(), 50); }, [mode]);

  const applyLink = () => {
    const v = url.trim();
    if (!v) c().unsetLink().run();
    else {
      const href = /^(https?:|mailto:|tel:)/i.test(v) ? v : `https://${v}`;
      if (sel.empty && !st.link) c().insertContent(`<a href="${href}">${v}</a> `).run();
      else c().extendMarkRange("link").setLink({ href }).run();
    }
    setMode("bar");
  };
  const openMode = (m: Mode) => {
    if (m === "link") setUrl(st.href);
    setMode((cur) => (cur === m ? "bar" : m));
  };
  const monthDay = (iso: string) => new Date(iso + "T12:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });

  return (
    <div className="pointer-events-none absolute inset-x-0 z-40 flex justify-center px-3" style={{ bottom: kb ? kb + 8 : "max(var(--sab), 12px)" }}>
      <MGlass
        layout
        depth={2}
        lens
        transition={SPRING.soft}
        style={{ borderRadius: mode === "bar" ? 28 : 24 }}
        className="pointer-events-auto w-full max-w-[440px] overflow-hidden"
        role="toolbar"
        aria-label="Formatting"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {mode === "bar" && (
            <motion.div key="bar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} className="hide-scroll flex h-14 items-center justify-between overflow-x-auto px-1.5">
              <TB icon={AArrowUp} label="Text styles" onClick={() => openMode("format")} />
              <TB icon={Bold} label="Bold" active={st.bold} onClick={() => c().toggleBold().run()} />
              <TB icon={Italic} label="Italic" active={st.italic} onClick={() => c().toggleItalic().run()} />
              <TB icon={Underline} label="Underline" active={st.underline} onClick={() => c().toggleUnderline().run()} />
              <TB icon={ListChecks} label="Checklist" active={st.task} onClick={() => c().toggleTaskList().run()} />
              <TB icon={List} label="Bulleted list" active={st.bullet} onClick={() => c().toggleBulletList().run()} />
              <TB icon={Link2} label="Link" active={st.link} onClick={() => openMode("link")} />
              <TB icon={Plus} label="Insert" onClick={() => openMode("insert")} />
            </motion.div>
          )}
          {mode === "format" && (
            <motion.div key="format" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} className="p-2">
              <div className="mb-1 flex items-center justify-between px-2 pt-1">
                <span className="text-sub font-semibold text-ink">Text</span>
                <button aria-label="Close" onMouseDown={keep} onClick={() => setMode("bar")} className="grid size-8 place-items-center rounded-full text-ink-2 hover:bg-hover"><Icon icon={ChevronDown} size={18} /></button>
              </div>
              <div className="grid grid-cols-4 gap-1">
                <Cell icon={Heading1} label="Title" active={st.h1} onClick={() => c().toggleHeading({ level: 1 }).run()} />
                <Cell icon={Heading2} label="Heading" active={st.h2} onClick={() => c().toggleHeading({ level: 2 }).run()} />
                <Cell icon={Heading3} label="Subhead" active={st.h3} onClick={() => c().toggleHeading({ level: 3 }).run()} />
                <Cell icon={Pilcrow} label="Body" onClick={() => c().setParagraph().run()} />
              </div>
              <div className="my-1.5 h-px bg-sep" />
              <div className="grid grid-cols-4 gap-1">
                <Cell icon={Bold} label="Bold" active={st.bold} onClick={() => c().toggleBold().run()} />
                <Cell icon={Italic} label="Italic" active={st.italic} onClick={() => c().toggleItalic().run()} />
                <Cell icon={Underline} label="Underline" active={st.underline} onClick={() => c().toggleUnderline().run()} />
                <Cell icon={Strikethrough} label="Strike" active={st.strike} onClick={() => c().toggleStrike().run()} />
                <Cell icon={Highlighter} label="Highlight" active={st.highlight} onClick={() => c().toggleHighlight().run()} />
                <Cell icon={Code} label="Code" active={st.code} onClick={() => c().toggleCode().run()} />
                <Cell icon={Quote} label="Quote" active={st.quote} onClick={() => c().toggleBlockquote().run()} />
                <Cell icon={Code2} label="Block" active={st.codeBlock} onClick={() => c().toggleCodeBlock().run()} />
              </div>
              <div className="my-1.5 h-px bg-sep" />
              <div className="grid grid-cols-4 gap-1">
                <Cell icon={List} label="Bullets" active={st.bullet} onClick={() => c().toggleBulletList().run()} />
                <Cell icon={ListOrdered} label="Numbered" active={st.ordered} onClick={() => c().toggleOrderedList().run()} />
                <Cell icon={IndentDecrease} label="Outdent" onClick={() => (st.task ? c().liftListItem("taskItem") : c().liftListItem("listItem")).run()} />
                <Cell icon={IndentIncrease} label="Indent" onClick={() => (st.task ? c().sinkListItem("taskItem") : c().sinkListItem("listItem")).run()} />
              </div>
            </motion.div>
          )}
          {mode === "insert" && (
            <motion.div key="insert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} className="p-2">
              <div className="mb-1 flex items-center justify-between px-2 pt-1">
                <span className="text-sub font-semibold text-ink">Insert</span>
                <button aria-label="Close" onMouseDown={keep} onClick={() => setMode("bar")} className="grid size-8 place-items-center rounded-full text-ink-2 hover:bg-hover"><Icon icon={ChevronDown} size={18} /></button>
              </div>
              <div className="grid grid-cols-4 gap-1">
                <Cell icon={ImageIc} label="Image" onClick={() => { setMode("bar"); actions.image(); }} />
                <Cell icon={FileUp} label="File" onClick={() => { setMode("bar"); actions.file(); }} />
                <Cell icon={PenLine} label="Sketch" onClick={() => { setMode("bar"); actions.sketch(); }} />
                <Cell icon={Table2} label="Table" onClick={() => { c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); setMode("bar"); }} />
                <Cell icon={Minus} label="Divider" onClick={() => { c().setHorizontalRule().run(); setMode("bar"); }} />
                <Cell icon={FileSymlink} label="Note link" onClick={() => { setMode("bar"); actions.noteLink(); }} />
                <Cell icon={CalendarClock} label="Due date" disabled={!st.inTask} onClick={() => setMode("due")} />
                <Cell icon={CalendarDays} label="Today" onClick={() => { c().insertContent(new Date().toLocaleDateString(undefined, { dateStyle: "medium" }) + " ").run(); setMode("bar"); }} />
              </div>
              {st.table && (
                <>
                  <div className="my-1.5 h-px bg-sep" />
                  <div className="grid grid-cols-4 gap-1">
                    <Cell icon={TableRowsSplit} label="Add row" onClick={() => c().addRowAfter().run()} />
                    <Cell icon={TableColumnsSplit} label="Add column" onClick={() => c().addColumnAfter().run()} />
                    <Cell icon={Trash2} label="Del. row" onClick={() => c().deleteRow().run()} />
                    <Cell icon={Trash2} label="Del. table" onClick={() => { c().deleteTable().run(); setMode("bar"); }} />
                  </div>
                </>
              )}
            </motion.div>
          )}
          {mode === "link" && (
            <motion.div key="link" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} className="flex items-center gap-2 p-2">
              <Glass depth={1} variant="clear" className="flex h-10 min-w-0 flex-1 items-center rounded-full px-3.5">
                <input
                  ref={inputRef} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste or type a link" inputMode="url" autoCapitalize="off" autoCorrect="off" aria-label="Link address"
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyLink(); } if (e.key === "Escape") setMode("bar"); }}
                  className="w-full bg-transparent text-body outline-none placeholder:text-ink-3"
                />
              </Glass>
              {st.link && <TB icon={Unlink} label="Remove link" onClick={() => { c().extendMarkRange("link").unsetLink().run(); setMode("bar"); }} />}
              {st.link && st.href && <TB icon={ExternalLink} label="Open link" onClick={() => window.open(st.href, "_blank", "noopener")} />}
              <GlassButton variant="tinted" onClick={applyLink} aria-label="Apply link" className="!px-3"><Icon icon={Check} size={18} /></GlassButton>
            </motion.div>
          )}
          {mode === "due" && (
            <motion.div key="due" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} className="flex items-center gap-2 p-2">
              <Glass depth={1} variant="clear" className="flex h-10 min-w-0 flex-1 items-center rounded-full px-3.5">
                <input
                  type="date" aria-label="Due date" defaultValue="" className="w-full bg-transparent text-body outline-none"
                  onChange={(e) => { if (e.target.value) { c().updateAttributes("taskItem", { due: monthDay(e.target.value) }).run(); setMode("bar"); } }}
                />
              </Glass>
              {st.due && <GlassButton variant="clear" onClick={() => { c().updateAttributes("taskItem", { due: null }).run(); setMode("bar"); }}>Clear</GlassButton>}
              <GlassButton variant="clear" onClick={() => setMode("bar")}>Cancel</GlassButton>
            </motion.div>
          )}
        </AnimatePresence>
      </MGlass>
    </div>
  );
}
