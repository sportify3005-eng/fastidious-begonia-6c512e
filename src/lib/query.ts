import type { Folder, Note, Scope, SortBy } from "@/types";
import { checklistProgress, displayTitle, hasChecklist, hasImage, searchBlob } from "./text";

export function folderDescendants(folders: Folder[], id: string): Set<string> {
  const out = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const f of folders) if (f.parentId && out.has(f.parentId) && !out.has(f.id)) { out.add(f.id); grew = true; }
  }
  return out;
}

export function scopePredicate(scope: Scope, folders: Folder[]): (n: Note) => boolean {
  switch (scope.kind) {
    case "trash": return (n) => !!n.trashedAt;
    case "archive": return (n) => !n.trashedAt && n.archived;
    case "favorites": return (n) => !n.trashedAt && !n.archived && n.favorite;
    case "folder": { const set = folderDescendants(folders, scope.id); return (n) => !n.trashedAt && !n.archived && !!n.folderId && set.has(n.folderId); }
    case "tag": return (n) => !n.trashedAt && !n.archived && n.tags.includes(scope.id);
    default: return (n) => !n.trashedAt && !n.archived;
  }
}

export function sortNotes(notes: Note[], by: SortBy, dir: "asc" | "desc", pinnedFirst: boolean) {
  const m = dir === "asc" ? 1 : -1;
  const arr = notes.slice();
  arr.sort((a, b) => {
    if (pinnedFirst && a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (by === "title") return m * displayTitle(a).localeCompare(displayTitle(b), undefined, { sensitivity: "base", numeric: true });
    return m * ((by === "created" ? a.createdAt - b.createdAt : a.updatedAt - b.updatedAt));
  });
  return arr;
}

export const scopeTitle = (scope: Scope, folders: Folder[], tags: { id: string; name: string }[]) => {
  switch (scope.kind) {
    case "all": return "All Notes";
    case "favorites": return "Favorites";
    case "archive": return "Archive";
    case "trash": return "Trash";
    case "folder": return folders.find((f) => f.id === scope.id)?.name ?? "Folder";
    case "tag": return "#" + (tags.find((t) => t.id === scope.id)?.name ?? "tag");
  }
};

export interface SearchFilters {
  folderId?: string | null;
  tagId?: string | null;
  pinned?: boolean;
  favorite?: boolean;
  checklist?: boolean;
  images?: boolean;
  locked?: boolean;
  archived?: boolean;
  range?: "day" | "week" | "month" | "year" | null;
}
export const hasFilters = (f: SearchFilters) => Object.values(f).some((v) => v);

const RANGE_MS = { day: 86400000, week: 7 * 86400000, month: 30 * 86400000, year: 365 * 86400000 };

export function runSearch(notes: Note[], query: string, f: SearchFilters, folders: Folder[]) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const now = Date.now();
  const folderSet = f.folderId ? folderDescendants(folders, f.folderId) : null;
  const out: { note: Note; score: number }[] = [];
  for (const n of notes) {
    if (n.trashedAt) continue;
    if (f.archived ? !n.archived : n.archived) continue;
    if (folderSet && (!n.folderId || !folderSet.has(n.folderId))) continue;
    if (f.tagId && !n.tags.includes(f.tagId)) continue;
    if (f.pinned && !n.pinned) continue;
    if (f.favorite && !n.favorite) continue;
    if (f.locked && !n.locked) continue;
    if (f.checklist && !hasChecklist(n.html)) continue;
    if (f.images && !hasImage(n.html)) continue;
    if (f.range && now - n.updatedAt > RANGE_MS[f.range]) continue;
    let score = 0;
    if (terms.length) {
      const blob = n.locked ? n.title.toLowerCase() : searchBlob(n);
      let ok = true;
      const title = n.title.toLowerCase();
      for (const t of terms) {
        if (!blob.includes(t)) { ok = false; break; }
        if (title.includes(t)) score += title.startsWith(t) ? 8 : 5;
        else score += 1;
      }
      if (!ok) continue;
    }
    out.push({ note: n, score });
  }
  out.sort((a, b) => b.score - a.score || b.note.updatedAt - a.note.updatedAt);
  return { results: out.slice(0, 300), total: out.length, terms };
}

export { checklistProgress };
