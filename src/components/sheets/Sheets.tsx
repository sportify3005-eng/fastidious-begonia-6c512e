import { useEffect, useMemo, useState } from "react";
import { Bell, Check, ChevronLeft, ChevronRight, Clock, Copy, FileDown, FileText, FolderPlus, History, Inbox, Link2, Lock, Plus, Share2, Tag, Trash2 } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Chip, EmptyState, Group, Row, SearchField, Toggle } from "@/components/ui/Controls";
import { GlassButton, Glass } from "@/components/ui/Glass";
import { Icon, FOLDER_ICON_KEYS, folderIcon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";
import { useData, allTemplates } from "@/store/data";
import { useUI } from "@/store/ui";
import { SOFT_COLORS, softBg, softVar } from "@/design/theme";
import { countWords, displayTitle, htmlToText, readingMinutes, wikiTargets } from "@/lib/text";
import { fullDate, relativeDate, toLocalInput } from "@/lib/format";
import { copyText, exportNote, noteAsMarkdown, shareNote, noteAsText } from "@/lib/exporters";
import { haptic } from "@/lib/haptics";
import type { Folder, Version } from "@/types";
import { createAndOpen } from "@/lib/actions";

/* ───────── Note details ───────── */
function InfoSheet() {
  const id = useUI((s) => s.infoNoteId);
  const set = useUI((s) => s.set);
  const toast = useUI((s) => s.toast);
  const note = useData((s) => (id ? s.byId[id] : undefined));
  const folder = useData((s) => (note?.folderId ? s.folders.find((f) => f.id === note.folderId) : undefined));
  const tags = useData((s) => s.tags);
  const notes = useData((s) => s.notes);
  const patch = useData((s) => s.patchNote);
  const passcode = useData((s) => s.settings.passcodeHash);
  const getVersions = useData((s) => s.getVersions);
  const [page, setPage] = useState<"main" | "history">("main");
  const [versions, setVersions] = useState<Version[]>([]);
  const [picked, setPicked] = useState<Version | null>(null);

  useEffect(() => { setPage("main"); setPicked(null); }, [id]);
  useEffect(() => { if (id) getVersions(id).then(setVersions); }, [id, page, getVersions]);

  const open = !!note;
  const words = note ? countWords(note.text) : 0;
  const backlinks = useMemo(() => {
    if (!note || !note.title.trim()) return [];
    const t = note.title.trim().toLowerCase();
    return notes.filter((n) => n.id !== note.id && !n.trashedAt && n.html.includes("data-wiki") && wikiTargets(n.html).includes(t)).slice(0, 12);
  }, [notes, note]);
  const close = () => set({ infoNoteId: null });

  const restore = (v: Version) => {
    if (!note) return;
    useData.getState().snapshot(note.id, true);
    setTimeout(() => {
      patch(note.id, { html: v.html, title: v.title });
      toast("Version restored");
      set({ infoNoteId: null });
    }, 60);
  };
  const share = async () => {
    if (!note) return;
    if ((await shareNote(note)) === "unsupported") { await copyText(noteAsText(note)); toast("Copied to clipboard"); }
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title={page === "history" ? "Version History" : "Details"}
      leading={page === "history" ? <GlassButton variant="clear" className="!px-2" onClick={() => { setPage("main"); setPicked(null); }}><Icon icon={ChevronLeft} size={18} />Back</GlassButton> : undefined}
      size="auto"
    >
      {note && page === "main" && (
        <div className="pt-2">
          <Group title="Note">
            <Row label="Created" value={fullDate(note.createdAt)} />
            <Row label="Modified" value={fullDate(note.updatedAt)} />
            <Row label="Words" value={words.toLocaleString()} />
            <Row label="Characters" value={note.text.length.toLocaleString()} />
            <Row label="Reading time" value={`${readingMinutes(words)} min`} />
          </Group>
          <Group title="Organize">
            <Row icon={folder ? folderIcon(folder.icon) : Inbox} iconColor={folder?.color} label="Folder" value={folder?.name ?? "None"} chevron onClick={() => set({ moveIds: [note.id] })} />
            <Row icon={Tag} iconColor="plum" label="Tags" value={note.tags.length ? note.tags.map((t) => "#" + (tags.find((x) => x.id === t)?.name ?? "")).join(" ") : "None"} chevron onClick={() => set({ tagIds: [note.id] })} />
            <Row icon={Bell} iconColor="amber" label="Reminder" value={note.reminderAt ? fullDate(note.reminderAt) : "None"} chevron onClick={() => set({ reminderId: note.id })} />
            <div className="flex min-h-11 items-center gap-3 px-4 py-2">
              <span className="flex-1 text-body text-ink">Label</span>
              <div className="flex items-center gap-1.5">
                {[null, ...SOFT_COLORS.map((c) => c.id)].map((c) => (
                  <button key={c ?? "none"} aria-label={c ?? "No label"} onClick={() => { haptic("light"); patch(note.id, { color: c }, false); }} className={cn("grid size-[22px] place-items-center rounded-full", note.color === c && "ring-2 ring-accent ring-offset-2 ring-offset-transparent")} style={{ background: c ? softVar(c) : "var(--sel)" }}>
                    {!c && <span className="h-px w-3 rotate-45 bg-ink-3" />}
                  </button>
                ))}
              </div>
            </div>
          </Group>
          <Group title="Privacy" footer="Locked notes hide their content and previews until you enter your passcode.">
            <Row icon={Lock} iconColor="slate" label="Lock note" right={<Toggle label="Lock note" checked={note.locked} onChange={(v) => {
              if (v && !passcode) set({ passcodeSetup: { onDone: () => patch(note.id, { locked: true }, false) } });
              else patch(note.id, { locked: v }, false);
            }} />} />
          </Group>
          <Group title={`Linked from${backlinks.length ? ` · ${backlinks.length}` : ""}`} footer={backlinks.length ? undefined : "Notes that link here with [[" + (note.title || "Title") + "]] will appear here."}>
            {backlinks.map((b) => (
              <Row key={b.id} icon={Link2} iconColor="blue" label={displayTitle(b)} chevron onClick={() => { set({ infoNoteId: null }); useUI.getState().openNote(b.id); }} />
            ))}
            {backlinks.length === 0 && <Row label={<span className="text-ink-3">No backlinks</span>} />}
          </Group>
          <Group title="History">
            <Row icon={History} iconColor="teal" label="Version history" value={versions.length ? `${versions.length}` : "None yet"} chevron onClick={() => setPage("history")} />
          </Group>
          <Group title="Share & export">
            <Row icon={Share2} iconColor="blue" label="Share…" onClick={share} />
            <Row icon={Copy} iconColor="slate" label="Copy as Markdown" onClick={async () => { await copyText(noteAsMarkdown(note)); toast("Markdown copied"); }} />
            <Row icon={FileDown} iconColor="red" label="Export as PDF" onClick={() => exportNote(note, "pdf")} />
            <Row icon={FileText} iconColor="green" label="Export as Markdown" onClick={() => exportNote(note, "md")} />
            <Row icon={FileText} iconColor="olive" label="Export as Text" onClick={() => exportNote(note, "txt")} />
            <Row icon={FileText} iconColor="orange" label="Export as HTML" onClick={() => exportNote(note, "html")} />
          </Group>
        </div>
      )}
      {note && page === "history" && (
        <div className="pt-2">
          {versions.length === 0 ? (
            <EmptyState icon={History} title="No versions yet" text="Versions are saved automatically as you write." />
          ) : (
            <>
              {picked && (
                <Glass depth={1} variant="clear" className="mb-4 rounded-r4 p-4">
                  <div className="mb-1 flex items-center justify-between text-foot text-ink-3 tnum"><span>{fullDate(picked.at)}</span><span>{picked.words} words</span></div>
                  <p className="line-clamp-6 whitespace-pre-line text-sub text-ink">{htmlToText(picked.html).slice(0, 420) || "Empty"}</p>
                  <GlassButton variant="tinted" block className="mt-3" onClick={() => restore(picked)}>Restore This Version</GlassButton>
                </Glass>
              )}
              <Group>
                {versions.map((v) => (
                  <Row key={v.id} onClick={() => setPicked(v)} right={picked?.id === v.id ? <Icon icon={Check} size={16} className="text-accent" /> : undefined}>
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-body text-ink tnum">{relativeDate(v.at)} · {new Date(v.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                      <span className="block text-foot text-ink-3 tnum">{v.words} words</span>
                    </span>
                  </Row>
                ))}
              </Group>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}

/* ───────── Move to folder ───────── */
function MoveSheet() {
  const ids = useUI((s) => s.moveIds);
  const set = useUI((s) => s.set);
  const folders = useData((s) => s.folders);
  const byId = useData((s) => s.byId);
  const batch = useData((s) => s.batch);
  const toast = useUI((s) => s.toast);
  const endSelect = useUI((s) => s.endSelect);
  const current = ids && ids.length === 1 ? byId[ids[0]]?.folderId ?? null : undefined;
  const rows = useMemo(() => {
    const out: { f: Folder; depth: number }[] = [];
    const walk = (parent: string | null, depth: number) => folders.filter((f) => f.parentId === parent).sort((a, b) => a.name.localeCompare(b.name)).forEach((f) => { out.push({ f, depth }); walk(f.id, depth + 1); });
    walk(null, 0);
    return out;
  }, [folders]);
  const move = (folderId: string | null, name: string) => {
    if (!ids) return;
    batch(ids, { type: "move", folderId });
    haptic("success");
    toast(`Moved to ${name}`);
    endSelect();
    set({ moveIds: null });
  };
  return (
    <Sheet open={!!ids} onClose={() => set({ moveIds: null })} title="Move to Folder" z={70}>
      <div className="pt-2">
        <Group>
          <Row icon={Inbox} label="No Folder" onClick={() => move(null, "Notes")} right={current === null ? <Icon icon={Check} size={16} className="text-accent" /> : undefined} />
          {rows.map(({ f, depth }) => (
            <Row key={f.id} icon={folderIcon(f.icon)} iconColor={f.color} onClick={() => move(f.id, f.name)} className="" right={current === f.id ? <Icon icon={Check} size={16} className="text-accent" /> : undefined}>
              <span className="min-w-0 flex-1 truncate text-left text-body text-ink" style={{ paddingLeft: depth * 16 }}>{f.name}</span>
            </Row>
          ))}
        </Group>
        <GlassButton block icon={FolderPlus} onClick={() => set({ folderEditor: { id: null, parentId: null } })}>New Folder</GlassButton>
      </div>
    </Sheet>
  );
}

/* ───────── Tags ───────── */
function TagSheet() {
  const ids = useUI((s) => s.tagIds);
  const set = useUI((s) => s.set);
  const tags = useData((s) => s.tags);
  const byId = useData((s) => s.byId);
  const batch = useData((s) => s.batch);
  const addTag = useData((s) => s.addTag);
  const [name, setName] = useState("");
  const sel = (ids ?? []).map((i) => byId[i]).filter(Boolean);
  const has = (t: string) => sel.length > 0 && sel.every((n) => n.tags.includes(t));
  const create = () => {
    const v = name.trim().replace(/^#/, "");
    if (!v || !ids) return;
    const t = addTag(v, SOFT_COLORS[Math.floor(Math.random() * SOFT_COLORS.length)].id);
    batch(ids, { type: "tag", tagId: t.id, add: true });
    setName("");
    haptic("light");
  };
  return (
    <Sheet open={!!ids} onClose={() => set({ tagIds: null })} title="Tags" z={70}>
      <div className="pt-2">
        <Glass depth={1} className="mb-4 flex h-11 items-center gap-2 rounded-full pl-4 pr-1.5">
          <Icon icon={Tag} size={17} className="text-ink-3" />
          <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} placeholder="New tag" aria-label="New tag" className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-3" />
          <GlassButton variant="tinted" disabled={!name.trim()} onClick={create} className="!h-8">Add</GlassButton>
        </Glass>
        {tags.length === 0 ? (
          <EmptyState icon={Tag} title="No tags yet" text="Add a tag above to organize across folders." />
        ) : (
          <Group>
            {tags.map((t) => (
              <Row key={t.id} onClick={() => ids && batch(ids, { type: "tag", tagId: t.id, add: !has(t.id) })} right={has(t.id) ? <Icon icon={Check} size={16} className="text-accent" /> : undefined}>
                <span className="size-2.5 rounded-full" style={{ background: softVar(t.color) }} />
                <span className="min-w-0 flex-1 truncate text-left text-body text-ink">{t.name}</span>
              </Row>
            ))}
          </Group>
        )}
      </div>
    </Sheet>
  );
}

/* ───────── Reminder ───────── */
function ReminderSheet() {
  const id = useUI((s) => s.reminderId);
  const set = useUI((s) => s.set);
  const toast = useUI((s) => s.toast);
  const note = useData((s) => (id ? s.byId[id] : undefined));
  const patch = useData((s) => s.patchNote);
  const time = useData((s) => s.settings.defaultReminderTime);
  const [val, setVal] = useState("");
  const at = (dayOffset: number, hm = time) => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    const [h, m] = hm.split(":").map(Number);
    d.setHours(h, m, 0, 0);
    return d.getTime();
  };
  useEffect(() => { if (note) setVal(toLocalInput(note.reminderAt ?? at(1))); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (ts: number) => {
    if (!id) return;
    if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission();
    patch(id, { reminderAt: ts }, false);
    haptic("success");
    toast(`Reminder set · ${fullDate(ts)}`);
    set({ reminderId: null });
  };
  return (
    <Sheet open={!!id && !!note} onClose={() => set({ reminderId: null })} title="Reminder" z={70}>
      <div className="pt-2">
        <div className="mb-3 flex flex-wrap gap-2">
          <Chip icon={Clock} onClick={() => { const t = new Date(); t.setHours(t.getHours() + 3, 0, 0, 0); setVal(toLocalInput(t.getTime())); }}>Later today</Chip>
          <Chip onClick={() => setVal(toLocalInput(at(1)))}>Tomorrow</Chip>
          <Chip onClick={() => setVal(toLocalInput(at(7)))}>Next week</Chip>
        </div>
        <Glass depth={1} className="mb-4 flex h-12 items-center rounded-r3 px-4">
          <input type="datetime-local" aria-label="Reminder date and time" value={val} onChange={(e) => setVal(e.target.value)} className="w-full bg-transparent text-body tnum outline-none" />
        </Glass>
        <GlassButton variant="tinted" size="lg" block disabled={!val || new Date(val).getTime() < Date.now() - 60000} onClick={() => save(new Date(val).getTime())}>Set Reminder</GlassButton>
        {note?.reminderAt && <GlassButton variant="danger" size="lg" block className="mt-2" onClick={() => { patch(id!, { reminderAt: null }, false); set({ reminderId: null }); toast("Reminder removed"); }}>Remove Reminder</GlassButton>}
        <p className="mt-3 px-2 text-center text-foot text-ink-3">Reminders fire while Folio is open or installed on your device.</p>
      </div>
    </Sheet>
  );
}

/* ───────── Link to note ───────── */
function LinkPicker() {
  const open = useUI((s) => s.linkPickerOpen);
  const pick = useUI((s) => s.linkPick);
  const set = useUI((s) => s.set);
  const notes = useData((s) => s.notes);
  const create = useData((s) => s.createNote);
  const [q, setQ] = useState("");
  useEffect(() => { if (open) setQ(""); }, [open]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return notes.filter((n) => !n.trashedAt && n.title.trim() && (!s || n.title.toLowerCase().includes(s))).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 40);
  }, [notes, q]);
  const done = (t: string) => { set({ linkPickerOpen: false }); setTimeout(() => pick?.(t), 120); };
  const exact = list.some((n) => n.title.trim().toLowerCase() === q.trim().toLowerCase());
  return (
    <Sheet open={open} onClose={() => set({ linkPickerOpen: false })} title="Link to Note" z={70} size="large">
      <div className="pt-2">
        <SearchField value={q} onChange={setQ} placeholder="Find a note" autoFocus className="mb-4" />
        <Group>
          {list.map((n) => <Row key={n.id} icon={FileText} iconColor="blue" label={n.title} onClick={() => done(n.title.trim())} />)}
          {q.trim() && !exact && <Row icon={Plus} iconColor="green" label={`Create “${q.trim()}”`} onClick={() => { create({ title: q.trim() }); done(q.trim()); }} />}
          {!list.length && !q.trim() && <Row label={<span className="text-ink-3">No titled notes yet</span>} />}
        </Group>
      </div>
    </Sheet>
  );
}

/* ───────── Templates ───────── */
function TemplatesSheet() {
  const open = useUI((s) => s.templatesOpen);
  const set = useUI((s) => s.set);
  const custom = useData((s) => s.customTemplates);
  const del = useData((s) => s.deleteTemplate);
  const fromTpl = useData((s) => s.noteFromTemplate);
  const scope = useUI((s) => s.scope);
  const layout = useUI((s) => s.layout);
  const all = allTemplates(custom);
  const use = (t: (typeof all)[number]) => {
    const n = fromTpl(t, scope.kind === "folder" && layout !== "phone" ? scope.id : undefined);
    haptic("medium");
    set({ templatesOpen: false });
    useUI.getState().openNote(n.id);
  };
  return (
    <Sheet open={open} onClose={() => set({ templatesOpen: false })} title="Templates" size="large" width={640}>
      <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
        {all.map((t) => (
          <div key={t.id} className="relative">
            <button onClick={() => use(t)} className="glass glass-1 glass-press flex h-[132px] w-full flex-col rounded-r4 p-3.5 text-left">
              <span className="grid size-8 place-items-center rounded-r2 bg-accent-soft text-accent"><Icon icon={folderIcon(t.icon)} size={17} /></span>
              <span className="mt-2.5 truncate text-callout font-semibold text-ink">{t.name}</span>
              <span className="line-clamp-2 text-foot text-ink-2">{t.description}</span>
            </button>
            {!t.builtin && (
              <button aria-label={`Delete ${t.name}`} onClick={() => { del(t.id); useUI.getState().toast("Template deleted"); }} className="absolute right-2 top-2 grid size-8 place-items-center rounded-full text-ink-3 hover:bg-hover">
                <Icon icon={Trash2} size={15} />
              </button>
            )}
          </div>
        ))}
      </div>
      {custom.length === 0 && <p className="px-2 pt-4 text-center text-foot text-ink-3">Save any note as a template from its ⋯ menu.</p>}
    </Sheet>
  );
}

/* ───────── Folder editor ───────── */
function FolderEditor() {
  const ed = useUI((s) => s.folderEditor);
  const set = useUI((s) => s.set);
  const folders = useData((s) => s.folders);
  const add = useData((s) => s.addFolder);
  const update = useData((s) => s.updateFolder);
  const del = useData((s) => s.deleteFolder);
  const confirm = useUI((s) => s.confirm);
  const existing = ed?.id ? folders.find((f) => f.id === ed.id) : undefined;
  const [name, setName] = useState("");
  const [color, setColor] = useState("slate");
  const [icon, setIcon] = useState("folder");
  const [parent, setParent] = useState<string | null>(null);
  useEffect(() => {
    if (!ed) return;
    setName(existing?.name ?? "");
    setColor(existing?.color ?? "slate");
    setIcon(existing?.icon ?? "folder");
    setParent(existing ? existing.parentId : ed.parentId);
  }, [ed]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => set({ folderEditor: null });
  const save = () => {
    const nm = name.trim() || "Untitled Folder";
    if (existing) update(existing.id, { name: nm, color, icon, parentId: parent });
    else add({ name: nm, color, icon, parentId: parent });
    haptic("success");
    close();
  };
  const blocked = useMemo(() => {
    if (!existing) return new Set<string>();
    const s = new Set([existing.id]);
    let grew = true;
    while (grew) { grew = false; for (const f of folders) if (f.parentId && s.has(f.parentId) && !s.has(f.id)) { s.add(f.id); grew = true; } }
    return s;
  }, [existing, folders]);
  return (
    <Sheet open={!!ed} onClose={close} title={existing ? "Edit Folder" : "New Folder"} z={75}>
      <div className="pt-2">
        <Glass depth={1} className="mb-5 flex h-12 items-center gap-3 rounded-r3 px-4">
          <span className="grid size-8 place-items-center rounded-r2" style={{ background: softBg(color), color: softVar(color) }}><Icon icon={folderIcon(icon)} size={18} /></span>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} placeholder="Folder name" aria-label="Folder name" className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-3" />
        </Glass>
        <h3 className="px-1 pb-2 text-foot font-medium uppercase tracking-wide text-ink-3">Color</h3>
        <div className="mb-5 flex flex-wrap gap-2.5 px-1">
          {SOFT_COLORS.map((c) => (
            <button key={c.id} aria-label={c.name} onClick={() => setColor(c.id)} className={cn("size-8 rounded-full ring-offset-2 ring-offset-transparent", color === c.id && "ring-2 ring-accent")} style={{ background: softVar(c.id) }} />
          ))}
        </div>
        <h3 className="px-1 pb-2 text-foot font-medium uppercase tracking-wide text-ink-3">Icon</h3>
        <div className="mb-5 grid grid-cols-7 gap-1.5">
          {FOLDER_ICON_KEYS.map((k) => (
            <button key={k} aria-label={k} onClick={() => setIcon(k)} className={cn("grid size-10 place-items-center rounded-r2 text-ink-2", icon === k ? "bg-accent-soft text-accent" : "hover:bg-hover")}><Icon icon={folderIcon(k)} size={19} /></button>
          ))}
        </div>
        <h3 className="px-1 pb-2 text-foot font-medium uppercase tracking-wide text-ink-3">Inside</h3>
        <div className="mb-5 flex flex-wrap gap-2">
          <Chip active={parent === null} onClick={() => setParent(null)}>Top level</Chip>
          {folders.filter((f) => !blocked.has(f.id)).map((f) => <Chip key={f.id} active={parent === f.id} onClick={() => setParent(f.id)}>{f.name}</Chip>)}
        </div>
        <GlassButton variant="tinted" size="lg" block onClick={save}>{existing ? "Save" : "Create Folder"}</GlassButton>
        {existing && (
          <GlassButton variant="danger" size="lg" block className="mt-2" onClick={async () => {
            if (await confirm({ title: `Delete “${existing.name}”?`, message: "Its notes move up one level. Nothing is lost.", confirmLabel: "Delete Folder", destructive: true })) { del(existing.id); close(); }
          }}>Delete Folder</GlassButton>
        )}
      </div>
    </Sheet>
  );
}

/* ───────── Quick capture ───────── */
function CaptureSheet() {
  const open = useUI((s) => s.captureOpen);
  const set = useUI((s) => s.set);
  const create = useData((s) => s.createNote);
  const toast = useUI((s) => s.toast);
  const [text, setText] = useState("");
  useEffect(() => { if (open) setText(""); }, [open]);
  const save = () => {
    const t = text.trim();
    if (!t) return;
    const [first, ...rest] = t.split("\n");
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    create({ title: first.slice(0, 120), html: rest.filter((l) => l.trim()).map((l) => `<p>${esc(l)}</p>`).join("") });
    haptic("success");
    toast("Captured");
    set({ captureOpen: false });
  };
  return (
    <Sheet open={open} onClose={() => set({ captureOpen: false })} title="Quick Capture" z={70}>
      <div className="pt-2">
        <textarea
          autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Jot something down…" aria-label="Quick capture text"
          onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") save(); }}
          className="h-36 w-full resize-none rounded-r3 bg-transparent p-1 text-body text-ink outline-none placeholder:text-ink-3"
        />
        <GlassButton variant="tinted" size="lg" block disabled={!text.trim()} onClick={save}>Save Note</GlassButton>
        <p className="mt-2 text-center text-foot text-ink-3">The first line becomes the title.</p>
      </div>
    </Sheet>
  );
}

export const SHORTCUTS: { group: string; items: [string, string][] }[] = [
  { group: "General", items: [["New note", "⌘ N"], ["Quick capture", "⌘ ⇧ N"], ["Search", "⌘ K"], ["Settings", "⌘ ,"], ["Toggle sidebar", "⌘ \\"], ["Keyboard shortcuts", "?"], ["Close sheet or menu", "Esc"]] },
  { group: "Editor", items: [["Bold", "⌘ B"], ["Italic", "⌘ I"], ["Underline", "⌘ U"], ["Highlight", "⌘ ⇧ H"], ["Strikethrough", "⌘ ⇧ S"], ["Inline code", "⌘ E"], ["Undo", "⌘ Z"], ["Redo", "⌘ ⇧ Z"], ["Insert menu", "/"], ["Link to note", "[[ ]]"]] },
  { group: "Markdown", items: [["Heading", "# ## ###"], ["Bullet list", "- or *"], ["Numbered list", "1."], ["Checklist", "[ ]"], ["Quote", ">"], ["Code block", "```"], ["Divider", "---"], ["Highlight", "==text=="]] },
];

export function ShortcutList() {
  return (
    <>
      {SHORTCUTS.map((g) => (
        <Group key={g.group} title={g.group}>
          {g.items.map(([a, b]) => (
            <Row key={a} label={a} right={<kbd className="rounded-md bg-sel px-2 py-0.5 text-foot text-ink-2 tnum">{b}</kbd>} />
          ))}
        </Group>
      ))}
    </>
  );
}

function ShortcutsSheet() {
  const open = useUI((s) => s.shortcutsOpen);
  const set = useUI((s) => s.set);
  return (
    <Sheet open={open} onClose={() => set({ shortcutsOpen: false })} title="Keyboard Shortcuts" size="large" z={70}>
      <div className="pt-2"><ShortcutList /></div>
    </Sheet>
  );
}

export function SheetsHost() {
  return (
    <>
      <InfoSheet />
      <MoveSheet />
      <TagSheet />
      <ReminderSheet />
      <LinkPicker />
      <TemplatesSheet />
      <FolderEditor />
      <CaptureSheet />
      <ShortcutsSheet />
    </>
  );
}

export { ChevronRight, createAndOpen };
