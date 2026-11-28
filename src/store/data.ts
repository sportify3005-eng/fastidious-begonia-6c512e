import { create } from "zustand";
import { DEFAULT_SETTINGS, type Folder, type Note, type Settings, type Tag, type Template, type Version, type VersionDoc } from "@/types";
import * as db from "@/lib/db";
import { countWords, htmlToText, uid } from "@/lib/text";
import { seedData, generateSamples } from "@/lib/seed";
import { BUILTIN_TEMPLATES } from "@/lib/templates";
import { markdownToHtml, textToHtml } from "@/lib/markdown";

type BatchOp =
  | { type: "pin"; value: boolean }
  | { type: "archive"; value: boolean }
  | { type: "trash" }
  | { type: "restore" }
  | { type: "move"; folderId: string | null }
  | { type: "tag"; tagId: string; add: boolean };

interface DataState {
  ready: boolean;
  notes: Note[];
  byId: Record<string, Note>;
  folders: Folder[];
  tags: Tag[];
  customTemplates: Template[];
  settings: Settings;

  init: () => Promise<void>;
  setSettings: (p: Partial<Settings>) => void;

  createNote: (p?: Partial<Note>) => Note;
  patchNote: (id: string, p: Partial<Note>, touch?: boolean) => void;
  batch: (ids: string[], op: BatchOp) => void;
  restoreNotes: (notes: Note[]) => void;
  duplicateNote: (id: string) => Note | null;
  deleteForever: (ids: string[]) => void;
  emptyTrash: () => void;
  noteFromTemplate: (t: Template, folderId?: string | null) => Note;

  addFolder: (f: Partial<Folder>) => Folder;
  updateFolder: (id: string, p: Partial<Folder>) => void;
  deleteFolder: (id: string) => void;
  addTag: (name: string, color?: string) => Tag;
  updateTag: (id: string, p: Partial<Tag>) => void;
  deleteTag: (id: string) => void;
  saveTemplate: (t: Omit<Template, "id">) => Template;
  deleteTemplate: (id: string) => void;

  getVersions: (noteId: string) => Promise<Version[]>;
  snapshot: (noteId: string, force?: boolean) => void;

  importFiles: (files: File[]) => Promise<number>;
  exportBackup: () => Promise<string>;
  restoreBackup: (json: string) => Promise<boolean>;
  addSamples: (n: number) => Promise<void>;
  removeSamples: () => void;
  eraseEverything: () => Promise<void>;
}

const pending = new Map<string, Note>();
const removed = new Set<string>();
let flushTimer: ReturnType<typeof setTimeout> | undefined;
let settingsTimer: ReturnType<typeof setTimeout> | undefined;

async function flush() {
  flushTimer = undefined;
  const items = [...pending.values()];
  const dels = [...removed];
  pending.clear();
  removed.clear();
  await db.putMany("notes", items);
  await db.removeMany("notes", dels);
}
const schedule = () => {
  if (!flushTimer) flushTimer = setTimeout(flush, 220);
};
if (typeof window !== "undefined") {
  const f = () => flushTimer && (clearTimeout(flushTimer), flush());
  window.addEventListener("pagehide", f);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && f());
}

const commit = (notes: Note[]) => {
  const byId: Record<string, Note> = {};
  for (const n of notes) byId[n.id] = n;
  return { notes, byId };
};

const blank = (p: Partial<Note> = {}): Note => {
  const t = Date.now();
  return {
    id: uid(), title: "", html: "", text: "", createdAt: t, updatedAt: t, folderId: null, tags: [], pinned: false, favorite: false,
    archived: false, trashedAt: null, color: null, locked: false, reminderAt: null, ...p,
  };
};

const snapTimers = new Map<string, ReturnType<typeof setTimeout>>();
const lastSnap = new Map<string, { at: number; html: string }>();

export const useData = create<DataState>((set, get) => ({
  ready: false,
  notes: [],
  byId: {},
  folders: [],
  tags: [],
  customTemplates: [],
  settings: DEFAULT_SETTINGS,

  async init() {
    let [notes, folders, tags, templates, metas] = await Promise.all([
      db.getAll<Note>("notes"), db.getAll<Folder>("folders"), db.getAll<Tag>("tags"), db.getAll<Template>("templates"),
      db.getAll<{ key: string; value: unknown }>("meta"),
    ]);
    const stored = (metas.find((m) => m.key === "settings")?.value ?? {}) as Partial<Settings>;
    const seeded = metas.some((m) => m.key === "seeded");
    const settings: Settings = { ...DEFAULT_SETTINGS, ...stored };
    if (!stored.themeId && typeof matchMedia !== "undefined") {
      settings.reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
      settings.reduceTransparency = matchMedia("(prefers-reduced-transparency: reduce)").matches;
    }
    if (!seeded && notes.length === 0) {
      const s = seedData();
      notes = s.notes; folders = s.folders; tags = s.tags;
      await Promise.all([db.putMany("notes", notes), db.putMany("folders", folders), db.putMany("tags", tags)]);
    }
    await db.putMany("meta", [{ key: "seeded", value: true }]);
    // trash auto-purge
    if (settings.trashDays > 0) {
      const cutoff = Date.now() - settings.trashDays * 86400000;
      const dead = notes.filter((n) => n.trashedAt && n.trashedAt < cutoff).map((n) => n.id);
      if (dead.length) {
        notes = notes.filter((n) => !dead.includes(n.id));
        await db.removeMany("notes", dead);
        await db.removeMany("versions", dead);
      }
    }
    set({ ...commit(notes), folders, tags, customTemplates: templates, settings, ready: true });
  },

  setSettings(p) {
    const settings = { ...get().settings, ...p };
    set({ settings });
    clearTimeout(settingsTimer);
    settingsTimer = setTimeout(() => db.putMany("meta", [{ key: "settings", value: settings }]), 150);
  },

  createNote(p = {}) {
    const { settings } = get();
    const n = blank({ folderId: settings.defaultFolderId, ...p });
    n.text = n.text || htmlToText(n.html);
    set((s) => commit([n, ...s.notes]));
    pending.set(n.id, n);
    schedule();
    return n;
  },

  patchNote(id, p, touch = true) {
    const cur = get().byId[id];
    if (!cur) return;
    const next: Note = { ...cur, ...p };
    if ("html" in p && p.html !== undefined && !("text" in p)) next.text = htmlToText(p.html);
    if (touch) next.updatedAt = Date.now();
    set((s) => {
      const notes = s.notes.slice();
      const i = notes.findIndex((n) => n.id === id);
      notes[i] = next;
      return commit(notes);
    });
    pending.set(id, next);
    schedule();
    if ("html" in p) {
      clearTimeout(snapTimers.get(id));
      snapTimers.set(id, setTimeout(() => get().snapshot(id), 9000));
    }
  },

  batch(ids, op) {
    const set_ = new Set(ids);
    const t = Date.now();
    const notes = get().notes.map((n) => {
      if (!set_.has(n.id)) return n;
      let m: Note = n;
      switch (op.type) {
        case "pin": m = { ...n, pinned: op.value }; break;
        case "archive": m = { ...n, archived: op.value, pinned: op.value ? false : n.pinned }; break;
        case "trash": m = { ...n, trashedAt: t, pinned: false }; break;
        case "restore": m = { ...n, trashedAt: null, archived: false }; break;
        case "move": m = { ...n, folderId: op.folderId }; break;
        case "tag": m = { ...n, tags: op.add ? [...new Set([...n.tags, op.tagId])] : n.tags.filter((x) => x !== op.tagId) }; break;
      }
      pending.set(m.id, m);
      return m;
    });
    set(commit(notes));
    schedule();
  },

  restoreNotes(list) {
    const map = new Map(list.map((n) => [n.id, n]));
    const notes = get().notes.map((n) => map.get(n.id) ?? n);
    list.forEach((n) => pending.set(n.id, n));
    set(commit(notes));
    schedule();
  },

  duplicateNote(id) {
    const n = get().byId[id];
    if (!n) return null;
    const d = blank({ ...n, id: uid(), title: n.title ? `${n.title} copy` : "", pinned: false, createdAt: Date.now(), updatedAt: Date.now(), locked: n.locked });
    set((s) => commit([d, ...s.notes]));
    pending.set(d.id, d);
    schedule();
    return d;
  },

  deleteForever(ids) {
    const s = new Set(ids);
    set((st) => commit(st.notes.filter((n) => !s.has(n.id))));
    ids.forEach((i) => { pending.delete(i); removed.add(i); });
    db.removeMany("versions", ids);
    schedule();
  },
  emptyTrash() {
    get().deleteForever(get().notes.filter((n) => n.trashedAt).map((n) => n.id));
  },

  noteFromTemplate(t, folderId) {
    const html = t.html.replace(/\{\{date\}\}/g, new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }));
    return get().createNote({ html, title: t.id === "tpl-blank" || t.id === "tpl-todo" ? "" : t.name, ...(folderId !== undefined ? { folderId } : {}) });
  },

  addFolder(f) {
    const folder: Folder = { id: uid(), name: "New Folder", parentId: null, color: "slate", icon: "folder", createdAt: Date.now(), ...f };
    set((s) => ({ folders: [...s.folders, folder] }));
    db.putMany("folders", [folder]);
    return folder;
  },
  updateFolder(id, p) {
    set((s) => ({ folders: s.folders.map((f) => (f.id === id ? { ...f, ...p } : f)) }));
    db.putMany("folders", [get().folders.find((f) => f.id === id)]);
  },
  deleteFolder(id) {
    const { folders, notes } = get();
    const gone = new Set<string>([id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const f of folders) if (f.parentId && gone.has(f.parentId) && !gone.has(f.id)) { gone.add(f.id); grew = true; }
    }
    const parent = folders.find((f) => f.id === id)?.parentId ?? null;
    // notes in deleted folders are lifted to the parent — nothing is ever lost silently
    const moved = notes.map((n) => (n.folderId && gone.has(n.folderId) ? (pending.set(n.id, { ...n, folderId: parent }), { ...n, folderId: parent }) : n));
    set({ ...commit(moved), folders: folders.filter((f) => !gone.has(f.id)) });
    db.removeMany("folders", [...gone]);
    schedule();
  },
  addTag(name, color = "slate") {
    const ex = get().tags.find((t) => t.name.toLowerCase() === name.toLowerCase());
    if (ex) return ex;
    const tag: Tag = { id: uid(), name, color };
    set((s) => ({ tags: [...s.tags, tag] }));
    db.putMany("tags", [tag]);
    return tag;
  },
  updateTag(id, p) {
    set((s) => ({ tags: s.tags.map((t) => (t.id === id ? { ...t, ...p } : t)) }));
    db.putMany("tags", [get().tags.find((t) => t.id === id)]);
  },
  deleteTag(id) {
    const notes = get().notes.map((n) => (n.tags.includes(id) ? (pending.set(n.id, { ...n, tags: n.tags.filter((t) => t !== id) }), { ...n, tags: n.tags.filter((t) => t !== id) }) : n));
    set({ ...commit(notes), tags: get().tags.filter((t) => t.id !== id) });
    db.removeMany("tags", [id]);
    schedule();
  },
  saveTemplate(t) {
    const tpl: Template = { ...t, id: uid() };
    set((s) => ({ customTemplates: [...s.customTemplates, tpl] }));
    db.putMany("templates", [tpl]);
    return tpl;
  },
  deleteTemplate(id) {
    set((s) => ({ customTemplates: s.customTemplates.filter((t) => t.id !== id) }));
    db.removeMany("templates", [id]);
  },

  async getVersions(noteId) {
    const d = await db.getOne<VersionDoc>("versions", noteId);
    return (d?.items ?? []).slice().sort((a, b) => b.at - a.at);
  },
  snapshot(noteId, force = false) {
    clearTimeout(snapTimers.get(noteId));
    const n = get().byId[noteId];
    if (!n || !n.text.trim()) return;
    const last = lastSnap.get(noteId);
    if (!force && last && (last.html === n.html || Date.now() - last.at < 60000)) return;
    (async () => {
      const doc = (await db.getOne<VersionDoc>("versions", noteId)) ?? { noteId, items: [] };
      if (!force && doc.items.length && doc.items[doc.items.length - 1].html === n.html) return;
      const v: Version = { id: uid(), noteId, at: Date.now(), title: n.title, html: n.html, words: countWords(n.text) };
      doc.items = [...doc.items, v].slice(-40);
      lastSnap.set(noteId, { at: v.at, html: n.html });
      await db.putMany("versions", [doc]);
    })();
  },

  async importFiles(files) {
    let count = 0;
    for (const f of files) {
      const raw = await f.text();
      const isMd = /\.(md|markdown)$/i.test(f.name);
      const name = f.name.replace(/\.[^.]+$/, "");
      let html = isMd ? markdownToHtml(raw) : textToHtml(raw);
      let title = name;
      const h1 = html.match(/^\s*<h1[^>]*>(.*?)<\/h1>/i);
      if (h1) { title = h1[1].replace(/<[^>]+>/g, ""); html = html.replace(h1[0], ""); }
      get().createNote({ title, html });
      count++;
    }
    return count;
  },

  async exportBackup() {
    await flush();
    const s = get();
    const versions = await db.getAll<VersionDoc>("versions");
    const settings = { ...s.settings, passcodeHash: null, passcodeSalt: null, biometricId: null };
    return JSON.stringify({ app: "folio", version: 1, exportedAt: Date.now(), notes: s.notes, folders: s.folders, tags: s.tags, templates: s.customTemplates, versions, settings });
  },
  async restoreBackup(json) {
    try {
      const d = JSON.parse(json);
      if (d.app !== "folio" || !Array.isArray(d.notes)) return false;
      await Promise.all(["notes", "folders", "tags", "templates", "versions"].map((s) => db.clearStore(s as db.StoreName)));
      await Promise.all([
        db.putMany("notes", d.notes), db.putMany("folders", d.folders ?? []), db.putMany("tags", d.tags ?? []),
        db.putMany("templates", d.templates ?? []), db.putMany("versions", d.versions ?? []),
      ]);
      const keep = get().settings;
      const settings = { ...DEFAULT_SETTINGS, ...d.settings, passcodeHash: keep.passcodeHash, passcodeSalt: keep.passcodeSalt, biometricId: keep.biometricId, onboarded: true };
      await db.putMany("meta", [{ key: "settings", value: settings }]);
      set({ ...commit(d.notes), folders: d.folders ?? [], tags: d.tags ?? [], customTemplates: d.templates ?? [], settings });
      return true;
    } catch {
      return false;
    }
  },

  async addSamples(n) {
    const samples = generateSamples(n, get().folders.map((f) => f.id));
    set((s) => commit([...s.notes, ...samples]));
    for (let i = 0; i < samples.length; i += 2000) await db.putMany("notes", samples.slice(i, i + 2000));
  },
  removeSamples() {
    get().deleteForever(get().notes.filter((n) => n.sample).map((n) => n.id));
  },
  async eraseEverything() {
    await Promise.all(db.STORES.map((s) => db.clearStore(s)));
    await db.putMany("meta", [{ key: "seeded", value: true }]);
    set({ ...commit([]), folders: [], tags: [], customTemplates: [], settings: { ...DEFAULT_SETTINGS, onboarded: true } });
  },
}));

export const allTemplates = (custom: Template[]) => [...BUILTIN_TEMPLATES, ...custom];
