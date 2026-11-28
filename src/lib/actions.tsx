import { Archive, ArchiveRestore, CheckCircle2, Copy, FolderInput, Heart, HeartOff, Info, Pin, PinOff, RotateCcw, Share2, Tag, Trash2, Undo2 } from "lucide-react";
import type { Note, Rect } from "@/types";
import type { MenuItem } from "@/store/ui";
import { useUI } from "@/store/ui";
import { useData } from "@/store/data";
import { haptic } from "./haptics";
import { Icon } from "@/components/ui/Icon";

const d = () => useData.getState();
const u = () => useUI.getState();
const ic = (I: Parameters<typeof Icon>[0]["icon"]) => <Icon icon={I} size={17} />;

export function createAndOpen(opts: { folderId?: string | null; origin?: Rect | null; html?: string; title?: string } = {}) {
  const ui = u();
  const folderId = opts.folderId !== undefined ? opts.folderId : ui.scope.kind === "folder" && ui.layout !== "phone" ? ui.scope.id : undefined;
  const n = d().createNote({ html: opts.html ?? "", title: opts.title ?? "", ...(folderId !== undefined ? { folderId } : {}) });
  haptic("medium");
  ui.openNote(n.id, opts.origin ?? null);
  return n;
}

export function trashNotes(ids: string[]) {
  const prev = ids.map((i) => d().byId[i]).filter(Boolean);
  d().batch(ids, { type: "trash" });
  const ui = u();
  if (ui.noteId && ids.includes(ui.noteId)) ui.set({ noteId: null });
  haptic("warning");
  ui.toast(ids.length > 1 ? `${ids.length} notes moved to Trash` : "Moved to Trash", { label: "Undo", fn: () => d().restoreNotes(prev) });
}
export function archiveNotes(ids: string[], value = true) {
  const prev = ids.map((i) => d().byId[i]).filter(Boolean);
  d().batch(ids, { type: "archive", value });
  haptic("light");
  u().toast(value ? "Archived" : "Unarchived", { label: "Undo", fn: () => d().restoreNotes(prev) });
}
export function restoreFromTrash(ids: string[]) {
  d().batch(ids, { type: "restore" });
  haptic("success");
  u().toast(ids.length > 1 ? `${ids.length} notes restored` : "Note restored");
}
export async function deleteForeverConfirm(ids: string[]) {
  const ok = await u().confirm({
    title: ids.length > 1 ? `Delete ${ids.length} notes?` : "Delete this note?",
    message: "This can’t be undone.",
    confirmLabel: "Delete Permanently",
    destructive: true,
  });
  if (!ok) return false;
  d().deleteForever(ids);
  const ui = u();
  if (ui.noteId && ids.includes(ui.noteId)) ui.set({ noteId: null });
  haptic("warning");
  ui.toast("Deleted");
  return true;
}
export function togglePin(n: Note) {
  d().patchNote(n.id, { pinned: !n.pinned }, false);
  haptic("light");
}

export function noteMenu(n: Note, opts: { select?: () => void } = {}): MenuItem[] {
  if (n.trashedAt)
    return [
      { label: "Restore", icon: ic(RotateCcw), onSelect: () => restoreFromTrash([n.id]) },
      { separator: true },
      { label: "Delete Permanently", icon: ic(Trash2), destructive: true, onSelect: () => deleteForeverConfirm([n.id]) },
    ];
  return [
    { label: n.pinned ? "Unpin" : "Pin", icon: ic(n.pinned ? PinOff : Pin), onSelect: () => togglePin(n) },
    { label: n.favorite ? "Remove Favorite" : "Favorite", icon: ic(n.favorite ? HeartOff : Heart), onSelect: () => d().patchNote(n.id, { favorite: !n.favorite }, false) },
    { separator: true },
    { label: "Move to Folder…", icon: ic(FolderInput), onSelect: () => u().set({ moveIds: [n.id] }) },
    { label: "Tags…", icon: ic(Tag), onSelect: () => u().set({ tagIds: [n.id] }) },
    { label: "Duplicate", icon: ic(Copy), onSelect: () => { d().duplicateNote(n.id); u().toast("Duplicated"); } },
    { label: "Details", icon: ic(Info), onSelect: () => u().set({ infoNoteId: n.id }) },
    ...(opts.select ? [{ label: "Select", icon: ic(CheckCircle2), onSelect: opts.select } as MenuItem] : []),
    { label: "Share…", icon: ic(Share2), onSelect: () => u().set({ infoNoteId: n.id }) },
    { separator: true },
    n.archived
      ? { label: "Unarchive", icon: ic(ArchiveRestore), onSelect: () => archiveNotes([n.id], false) }
      : { label: "Archive", icon: ic(Archive), onSelect: () => archiveNotes([n.id]) },
    { label: "Delete", icon: ic(Trash2), destructive: true, onSelect: () => trashNotes([n.id]) },
  ];
}

export const undoIcon = Undo2;
