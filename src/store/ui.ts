import { create } from "zustand";
import type { ReactNode } from "react";
import type { Rect, Scope } from "@/types";
import { BREAKPOINT } from "@/design/tokens";
import { uid } from "@/lib/text";

export type Layout = "phone" | "tablet" | "desktop";
export type Tab = "notes" | "folders" | "search" | "settings";
export type Route =
  | { key: string; kind: "scope"; scope: Scope }
  | { key: string; kind: "editor"; noteId: string; origin: Rect | null };

export interface MenuItem {
  label?: string;
  icon?: ReactNode;
  onSelect?: () => void;
  destructive?: boolean;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  header?: string;
  hint?: string;
}
export interface Toast {
  id: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}
export interface ConfirmReq {
  title: string;
  message?: string;
  confirmLabel: string;
  destructive?: boolean;
  resolve: (ok: boolean) => void;
}

interface UIState {
  layout: Layout;
  tab: Tab;
  stack: Route[];
  exitMode: "swipe" | "origin" | "slide";
  scope: Scope;
  noteId: string | null;
  sidebarOpen: boolean;
  sidebarHidden: boolean;

  infoNoteId: string | null;
  templatesOpen: boolean;
  settingsOpen: boolean;
  searchOpen: boolean;
  captureOpen: boolean;
  shortcutsOpen: boolean;
  folderEditor: { id: string | null; parentId: string | null } | null;
  moveIds: string[] | null;
  tagIds: string[] | null;
  reminderId: string | null;
  linkPickerOpen: boolean;
  linkPick: ((title: string) => void) | null;
  newMenuAt: { x: number; y: number } | null;

  selecting: boolean;
  selected: string[];

  toasts: Toast[];
  confirmReq: ConfirmReq | null;
  menu: { x: number; y: number; items: MenuItem[]; align?: "left" | "right" } | null;

  appLocked: boolean;
  unlocked: string[];
  unlockPrompt: { noteId: string | null; onDone?: () => void } | null;
  passcodeSetup: { onDone?: () => void } | null;
  online: boolean;

  set: (p: Partial<UIState>) => void;
  setLayout: (l: Layout) => void;
  setTab: (t: Tab) => void;
  openNote: (id: string, origin?: Rect | null) => void;
  openScope: (s: Scope) => void;
  back: (mode?: "swipe" | "origin" | "slide") => void;
  popSilently: () => void;
  toast: (text: string, action?: { label: string; fn: () => void }) => void;
  dismissToast: (id: string) => void;
  confirm: (r: Omit<ConfirmReq, "resolve">) => Promise<boolean>;
  openMenu: (x: number, y: number, items: MenuItem[], align?: "left" | "right") => void;
  closeMenu: () => void;
  toggleSelect: (id: string) => void;
  endSelect: () => void;
  unlockNote: (id: string) => void;
}

const layoutFor = (): Layout => {
  const w = window.innerWidth;
  return w >= BREAKPOINT.desktop ? "desktop" : w >= BREAKPOINT.tablet ? "tablet" : "phone";
};

export const useUI = create<UIState>((set, get) => ({
  layout: layoutFor(),
  tab: "notes",
  stack: [],
  exitMode: "slide",
  scope: { kind: "all" },
  noteId: null,
  sidebarOpen: false,
  sidebarHidden: false,

  infoNoteId: null,
  templatesOpen: false,
  settingsOpen: false,
  searchOpen: false,
  captureOpen: false,
  shortcutsOpen: false,
  folderEditor: null,
  moveIds: null,
  tagIds: null,
  reminderId: null,
  linkPickerOpen: false,
  linkPick: null,
  newMenuAt: null,

  selecting: false,
  selected: [],
  toasts: [],
  confirmReq: null,
  menu: null,
  appLocked: false,
  unlocked: [],
  unlockPrompt: null,
  passcodeSetup: null,
  online: navigator.onLine,

  set: (p) => set(p),

  setLayout(layout) {
    const prev = get().layout;
    if (prev === layout) return;
    if (prev === "phone" && layout !== "phone") {
      const st = get().stack;
      const ed = [...st].reverse().find((r) => r.kind === "editor");
      const sc = [...st].reverse().find((r) => r.kind === "scope");
      set({ layout, stack: [], noteId: ed && ed.kind === "editor" ? ed.noteId : get().noteId, scope: sc && sc.kind === "scope" ? sc.scope : get().scope });
    } else if (layout === "phone") {
      set({ layout, stack: get().noteId ? [{ key: uid(), kind: "editor", noteId: get().noteId!, origin: null }] : [], tab: "notes", sidebarOpen: false });
    } else set({ layout });
  },

  setTab(tab) {
    set({ tab, stack: [], selecting: false, selected: [] });
  },

  openNote(id, origin = null) {
    if (get().layout === "phone") {
      history.pushState({ f: 1 }, "");
      set((s) => ({ stack: [...s.stack, { key: uid(), kind: "editor", noteId: id, origin }], exitMode: "slide" }));
    } else set({ noteId: id, sidebarOpen: false });
  },
  openScope(scope) {
    if (get().layout === "phone") {
      history.pushState({ f: 1 }, "");
      set((s) => ({ stack: [...s.stack, { key: uid(), kind: "scope", scope }], exitMode: "slide", selecting: false, selected: [] }));
    } else set({ scope, sidebarOpen: false, selecting: false, selected: [] });
  },
  back(mode = "slide") {
    if (get().stack.length) {
      set({ exitMode: mode });
      history.back();
    }
  },
  popSilently() {
    set((s) => ({ stack: s.stack.slice(0, -1), selecting: false, selected: [] }));
  },

  toast(text, action) {
    const id = uid();
    set((s) => ({ toasts: [...s.toasts.slice(-1), { id, text, actionLabel: action?.label, onAction: action?.fn }] }));
    setTimeout(() => get().dismissToast(id), action ? 5200 : 2600);
  },
  dismissToast(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
  confirm(r) {
    return new Promise<boolean>((resolve) => {
      get().confirmReq?.resolve(false);
      set({ confirmReq: { ...r, resolve } });
    });
  },
  openMenu(x, y, items, align) {
    set({ menu: { x, y, items, align } });
  },
  closeMenu() {
    set({ menu: null });
  },
  toggleSelect(id) {
    set((s) => {
      const selected = s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id];
      return { selected, selecting: true };
    });
  },
  endSelect() {
    set({ selecting: false, selected: [] });
  },
  unlockNote(id) {
    set((s) => ({ unlocked: [...new Set([...s.unlocked, id])] }));
  },
}));

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    const s = useUI.getState();
    if (s.stack.length) s.popSilently();
  });
  window.addEventListener("resize", () => useUI.getState().setLayout(layoutFor()));
  window.addEventListener("online", () => useUI.setState({ online: true }));
  window.addEventListener("offline", () => useUI.setState({ online: false }));
}
