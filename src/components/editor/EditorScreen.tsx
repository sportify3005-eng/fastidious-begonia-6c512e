import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { Archive, Bell, ChevronLeft, Copy, FileStack, FolderInput, Heart, HeartOff, Info, Lock, LockOpen, MoreHorizontal, Pin, PinOff, Redo2, Tag, Trash2, Undo2, FileX2 } from "lucide-react";
import type { Note } from "@/types";
import { cn } from "@/utils/cn";
import { useData } from "@/store/data";
import { useUI } from "@/store/ui";
import { buildExtensions } from "./extensions";
import { EditorToolbar, type EditorActions } from "./EditorToolbar";
import { SlashMenu, buildSlashItems, filterSlash, type SlashItem } from "./SlashMenu";
import { SketchSheet } from "./SketchSheet";
import { NavBar, BarGroup } from "@/components/chrome/NavBar";
import { Glass, GlassButton, IconButton } from "@/components/ui/Glass";
import { Icon, folderIcon } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/Controls";
import { useDebouncedCallback } from "@/lib/hooks";
import { countWords, displayTitle, readingMinutes } from "@/lib/text";
import { imageToDataUrl, readDataUrl } from "@/lib/exporters";
import { archiveNotes, trashNotes, togglePin } from "@/lib/actions";
import { fullDate, relativeDate } from "@/lib/format";
import { softVar } from "@/design/theme";

const ic = (I: Parameters<typeof Icon>[0]["icon"]) => <Icon icon={I} size={17} />;

function pickFile(accept: string, cb: (f: File) => void) {
  const i = document.createElement("input");
  i.type = "file";
  i.accept = accept;
  i.onchange = () => i.files?.[0] && cb(i.files[0]);
  i.click();
}

/** Gate: handles missing and locked notes, then mounts the real editor. */
export function EditorScreen({ noteId, back }: { noteId: string; back?: () => void }) {
  const note = useData((s) => s.byId[noteId]);
  const unlocked = useUI((s) => s.unlocked.includes(noteId));
  const set = useUI((s) => s.set);
  if (!note)
    return (
      <div className="relative h-full">
        <NavBar leading={back ? <BarGroup><IconButton icon={ChevronLeft} label="Back" variant="plain" onClick={back} /></BarGroup> : undefined} />
        <div className="grid h-full place-items-center"><EmptyState icon={FileX2} title="Note not found" text="It may have been deleted." /></div>
      </div>
    );
  if (note.locked && !unlocked)
    return (
      <div className="relative h-full">
        <NavBar leading={back ? <BarGroup><IconButton icon={ChevronLeft} label="Back" variant="plain" onClick={back} /></BarGroup> : undefined} />
        <div className="grid h-full place-items-center px-8">
          <div className="flex max-w-[280px] flex-col items-center text-center">
            <Glass depth={2} lens className="mb-4 grid size-16 place-items-center rounded-full text-ink-2"><Icon icon={Lock} size={26} /></Glass>
            <h2 className="text-title font-semibold text-ink">This note is locked</h2>
            <p className="mt-1 text-sub text-ink-2">Enter your passcode to read or edit it.</p>
            <GlassButton variant="tinted" size="lg" className="mt-5" onClick={() => set({ unlockPrompt: { noteId } })}>Unlock</GlassButton>
          </div>
        </div>
      </div>
    );
  return <EditorBody key={noteId} note={note} back={back} />;
}

function EditorBody({ note: initialNote, back }: { note: Note; back?: () => void }) {
  const noteId = initialNote.id;
  const note = useData((s) => s.byId[noteId]) ?? initialNote;
  const settings = useData((s) => s.settings);
  const folder = useData((s) => (note.folderId ? s.folders.find((f) => f.id === note.folderId) : undefined));
  const tags = useData((s) => s.tags);
  const patch = useData((s) => s.patchNote);
  const ui = useUI();
  const [title, setTitle] = useState(initialNote.title);
  const [saved, setSaved] = useState(true);
  const [sketch, setSketch] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const saveHtml = useDebouncedCallback((html: string) => { patch(noteId, { html }); setSaved(true); }, 280);
  const saveTitle = useDebouncedCallback((t: string) => { patch(noteId, { title: t }); setSaved(true); }, 280);

  const [slash, setSlash] = useState<{ from: number; q: string; x: number; y: number } | null>(null);
  const [slashIdx, setSlashIdx] = useState(0);
  const slashRef = useRef<{ s: typeof slash; items: SlashItem[]; idx: number; dismissed: number }>({ s: null, items: [], idx: 0, dismissed: -1 });
  const pickRef = useRef<(i: SlashItem) => void>(() => {});

  const actionsRef = useRef<EditorActions>({ image() {}, file() {}, sketch() {}, noteLink() {} });
  const items = useMemo(() => buildSlashItems({ image: () => actionsRef.current.image(), file: () => actionsRef.current.file(), sketch: () => actionsRef.current.sketch(), noteLink: () => actionsRef.current.noteLink() }), []);
  const filtered = useMemo(() => (slash ? filterSlash(items, slash.q) : []), [slash, items]);
  slashRef.current = { s: slash, items: filtered, idx: slashIdx, dismissed: slashRef.current.dismissed };

  const openWiki = (t: string) => {
    const { notes } = useData.getState();
    const hit = notes.find((n) => !n.trashedAt && (n.title.trim().toLowerCase() === t.toLowerCase()));
    if (hit) ui.openNote(hit.id);
    else { const n = useData.getState().createNote({ title: t }); ui.toast(`Created “${t}”`); ui.openNote(n.id); }
  };

  const insertImageFile = async (f: File) => {
    const src = await imageToDataUrl(f);
    editor?.chain().focus().setImage({ src, alt: f.name }).run();
  };

  const editor = useEditor({
    extensions: useMemo(() => buildExtensions("Start writing…  type / for commands"), []),
    content: initialNote.html || "",
    autofocus: false,
    editorProps: {
      attributes: { class: "note-prose", spellcheck: String(settings.spellcheck), "aria-label": "Note body", autocapitalize: "sentences" },
      handleKeyDown: (_v, e) => {
        const r = slashRef.current;
        if (!r.s || !r.items.length) return false;
        if (e.key === "ArrowDown") { setSlashIdx((i) => (i + 1) % r.items.length); return true; }
        if (e.key === "ArrowUp") { setSlashIdx((i) => (i - 1 + r.items.length) % r.items.length); return true; }
        if (e.key === "Enter" || e.key === "Tab") { pickRef.current(r.items[Math.min(r.idx, r.items.length - 1)]); return true; }
        if (e.key === "Escape") { r.dismissed = r.s.from; setSlash(null); return true; }
        return false;
      },
      handleClick: (_v, _pos, e) => {
        const t = e.target as HTMLElement;
        const w = t.closest?.("a[data-wiki]");
        if (w) { e.preventDefault(); openWiki(w.getAttribute("data-wiki") || ""); return true; }
        const att = t.closest?.("[data-attachment]");
        if (att) {
          const a = document.createElement("a");
          a.href = att.getAttribute("data-src") || "";
          a.download = att.getAttribute("data-name") || "file";
          a.click();
          return true;
        }
        const a = t.closest?.("a[href]");
        if (a && (e.metaKey || e.ctrlKey)) { window.open(a.getAttribute("href") || "", "_blank", "noopener"); return true; }
        return false;
      },
      handlePaste: (_v, e) => {
        const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/"));
        if (f) { e.preventDefault(); insertImageFile(f); return true; }
        return false;
      },
      handleDrop: (_v, e) => {
        const f = [...(((e as DragEvent).dataTransfer?.files) ?? [])].find((x) => x.type.startsWith("image/"));
        if (f) { e.preventDefault(); insertImageFile(f); return true; }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => { setSaved(false); saveHtml(ed.getHTML()); detect(ed); },
    onSelectionUpdate: ({ editor: ed }) => detect(ed),
  });

  function detect(ed: NonNullable<typeof editor>) {
    const { selection } = ed.state;
    if (!selection.empty || ed.isActive("codeBlock")) return setSlash(null);
    const $from = selection.$from;
    const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
    const m = /(?:^|\s)\/([\w-]*)$/.exec(before);
    if (!m) { slashRef.current.dismissed = -1; return setSlash(null); }
    const from = selection.from - m[1].length - 1;
    if (slashRef.current.dismissed === from) return setSlash(null);
    const c = ed.view.coordsAtPos(selection.from);
    setSlash((cur) => (cur && cur.from === from && cur.q === m[1] ? cur : { from, q: m[1], x: c.left, y: c.bottom }));
    if (!slashRef.current.s || slashRef.current.s.q !== m[1]) setSlashIdx(0);
  }

  pickRef.current = (it) => {
    if (!editor || !slashRef.current.s) return;
    editor.chain().focus().deleteRange({ from: slashRef.current.s.from, to: editor.state.selection.from }).run();
    setSlash(null);
    it.run(editor);
  };

  actionsRef.current = {
    image: () => pickFile("image/*", insertImageFile),
    file: () =>
      pickFile("*/*", async (f) => {
        if (f.size > 5 * 1024 * 1024) return ui.toast("Files up to 5 MB can be attached");
        const src = await readDataUrl(f);
        editor?.chain().focus().insertContent({ type: "attachment", attrs: { name: f.name, size: f.size, src } }).run();
      }),
    sketch: () => setSketch(true),
    noteLink: () =>
      ui.set({
        linkPickerOpen: true,
        linkPick: (t) => editor?.chain().focus().insertContent({ type: "text", text: t, marks: [{ type: "wikiLink", attrs: { title: t } }] }).insertContent(" ").run(),
      }),
  };

  useEffect(() => {
    if (!editor) return;
    if (!initialNote.title && !initialNote.text) {
      if (settings.startWith === "title") titleRef.current?.focus();
      else editor.commands.focus("end");
    }
    return () => {
      saveHtml.flush();
      saveTitle.flush();
      useData.getState().snapshot(noteId);
      if (useData.getState().byId[noteId]?.locked) useUI.setState((s) => ({ unlocked: s.unlocked.filter((i) => i !== noteId) }));
    };
  }, [editor]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = titleRef.current;
    if (t) { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; }
  }, [title]);

  const es = useEditorState({
    editor,
    selector: ({ editor: e }) => ({ undo: !!e?.can().undo(), redo: !!e?.can().redo(), text: e?.getText() ?? "" }),
  });
  const words = countWords(es?.text ?? note.text);
  const chars = (es?.text ?? note.text).length;

  const more = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const d = useData.getState();
    ui.openMenu(r.right, r.bottom + 8, [
      { label: note.pinned ? "Unpin" : "Pin", icon: ic(note.pinned ? PinOff : Pin), onSelect: () => togglePin(note) },
      { label: note.favorite ? "Remove Favorite" : "Favorite", icon: ic(note.favorite ? HeartOff : Heart), onSelect: () => patch(noteId, { favorite: !note.favorite }, false) },
      { label: note.locked ? "Remove Lock" : "Lock Note", icon: ic(note.locked ? LockOpen : Lock), onSelect: () => {
        if (note.locked) { patch(noteId, { locked: false }, false); ui.toast("Lock removed"); }
        else if (!settings.passcodeHash) ui.set({ passcodeSetup: { onDone: () => { patch(noteId, { locked: true }, false); ui.toast("Note locked"); } } });
        else { patch(noteId, { locked: true }, false); ui.toast("Note locked"); }
      } },
      { label: "Reminder…", icon: ic(Bell), onSelect: () => ui.set({ reminderId: noteId }) },
      { separator: true },
      { label: "Move to Folder…", icon: ic(FolderInput), onSelect: () => ui.set({ moveIds: [noteId] }) },
      { label: "Tags…", icon: ic(Tag), onSelect: () => ui.set({ tagIds: [noteId] }) },
      { label: "Duplicate", icon: ic(Copy), onSelect: () => { d.duplicateNote(noteId); ui.toast("Duplicated"); } },
      { label: "Save as Template", icon: ic(FileStack), onSelect: () => { d.saveTemplate({ name: displayTitle(note), description: "Custom template", icon: "file", html: note.html }); ui.toast("Saved as template"); } },
      { separator: true },
      { label: "Archive", icon: ic(Archive), onSelect: () => { archiveNotes([noteId]); back?.(); } },
      { label: "Delete", icon: ic(Trash2), destructive: true, onSelect: () => { trashNotes([noteId]); back?.(); } },
    ], "right");
  };

  return (
    <div className="relative h-full overflow-hidden" style={{ background: "color-mix(in srgb, var(--surface) 74%, transparent)" }}>
      <NavBar
        title={displayTitle({ title, text: note.text })}
        showTitle={scrolled}
        leading={back ? <BarGroup><IconButton icon={ChevronLeft} label="Back" variant="plain" onClick={back} /></BarGroup> : undefined}
        trailing={
          <div className="pointer-events-none flex items-center gap-2">
            <BarGroup>
              <IconButton icon={Undo2} label="Undo" variant="plain" disabled={!es?.undo} onClick={() => editor?.chain().focus().undo().run()} />
              <IconButton icon={Redo2} label="Redo" variant="plain" disabled={!es?.redo} onClick={() => editor?.chain().focus().redo().run()} />
            </BarGroup>
            <BarGroup>
              <IconButton icon={Info} label="Details" variant="plain" onClick={() => ui.set({ infoNoteId: noteId })} />
              <IconButton icon={MoreHorizontal} label="More" variant="plain" onClick={more} />
            </BarGroup>
          </div>
        }
      />
      <div className="edge-fade edge-top" />
      <div ref={scrollRef} className="scroll-y h-full" onScroll={(e) => setScrolled((e.target as HTMLElement).scrollTop > 56)}>
        <div className="mx-auto w-full max-w-[720px] px-5" style={{ paddingTop: "calc(var(--sat) + 76px)", paddingBottom: "calc(var(--kb) + 180px)", fontSize: `${settings.editorFontScale * 100}%` }}>
          <textarea
            ref={titleRef}
            rows={1}
            value={title}
            placeholder="Title"
            aria-label="Title"
            spellCheck={settings.spellcheck}
            enterKeyHint="next"
            onChange={(e) => { setTitle(e.target.value.replace(/\n/g, " ")); setSaved(false); saveTitle(e.target.value.replace(/\n/g, " ")); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); editor?.commands.focus("start"); } }}
            className="title-input"
          />
          <div className="mb-4 mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-foot text-ink-3">
            <time className="tnum" title={fullDate(note.createdAt)}>{relativeDate(note.updatedAt)}</time>
            {folder && <button onClick={() => ui.set({ moveIds: [noteId] })} className="flex items-center gap-1.5 rounded-full hover:text-ink"><Icon icon={folderIcon(folder.icon)} size={13} /><span style={{ color: softVar(folder.color) }}>{folder.name}</span></button>}
            {note.tags.map((t) => { const tg = tags.find((x) => x.id === t); return tg ? <button key={t} onClick={() => ui.set({ tagIds: [noteId] })} className="rounded-full" style={{ color: softVar(tg.color) }}>#{tg.name}</button> : null; })}
            {note.reminderAt && <button onClick={() => ui.set({ reminderId: noteId })} className="flex items-center gap-1 text-accent tnum"><Icon icon={Bell} size={13} />{fullDate(note.reminderAt)}</button>}
            {note.locked && <Icon icon={Lock} size={13} />}
          </div>
          <EditorContent editor={editor} />
          {settings.showCounts && (
            <p className={cn("mt-10 text-center text-foot text-ink-3 tnum")} aria-live="polite">
              {saved ? "Saved" : "Saving…"} · {words.toLocaleString()} {words === 1 ? "word" : "words"} · {chars.toLocaleString()} chars · {readingMinutes(words)} min read
            </p>
          )}
        </div>
      </div>
      <div className="edge-fade edge-bottom" style={{ height: "calc(var(--sab) + 90px)" }} />
      {editor && <EditorToolbar editor={editor} actions={{ image: () => actionsRef.current.image(), file: () => actionsRef.current.file(), sketch: () => actionsRef.current.sketch(), noteLink: () => actionsRef.current.noteLink() }} />}
      {slash && filtered.length > 0 && <SlashMenu items={filtered} index={Math.min(slashIdx, filtered.length - 1)} x={slash.x} y={slash.y} onPick={(i) => pickRef.current(i)} onHover={setSlashIdx} />}
      <SketchSheet open={sketch} onClose={() => setSketch(false)} onInsert={(src) => editor?.chain().focus().setImage({ src, alt: "Sketch" }).run()} />
    </div>
  );
}
