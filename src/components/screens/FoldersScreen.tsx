import { useMemo, useState } from "react";
import { Archive, ChevronRight, FolderPlus, Heart, Inbox, MoreHorizontal, Plus, Trash2, Hash } from "lucide-react";
import { cn } from "@/utils/cn";
import { useData } from "@/store/data";
import { useUI } from "@/store/ui";
import { softBg, softVar } from "@/design/theme";
import { NavBar, BarGroup } from "@/components/chrome/NavBar";
import { IconButton, Glass } from "@/components/ui/Glass";
import { Chip, Group, Row } from "@/components/ui/Controls";
import { Icon, folderIcon } from "@/components/ui/Icon";
import { useLongPress } from "@/components/notes/NoteItem";
import type { Folder } from "@/types";
import type { Scope } from "@/types";

export function useCounts() {
  const notes = useData((s) => s.notes);
  return useMemo(() => {
    const byFolder: Record<string, number> = {};
    const byTag: Record<string, number> = {};
    let all = 0, fav = 0, arch = 0, trash = 0;
    for (const n of notes) {
      if (n.trashedAt) { trash++; continue; }
      if (n.archived) { arch++; continue; }
      all++;
      if (n.favorite) fav++;
      if (n.folderId) byFolder[n.folderId] = (byFolder[n.folderId] || 0) + 1;
      for (const t of n.tags) byTag[t] = (byTag[t] || 0) + 1;
    }
    return { byFolder, byTag, all, fav, arch, trash };
  }, [notes]);
}

export function folderMenu(f: Folder, x: number, y: number) {
  const ui = useUI.getState();
  ui.openMenu(x, y, [
    { label: "Edit Folder", onSelect: () => ui.set({ folderEditor: { id: f.id, parentId: f.parentId } }) },
    { label: "New Subfolder", onSelect: () => ui.set({ folderEditor: { id: null, parentId: f.id } }) },
  ]);
}

export function FolderTree({ onOpen, activeScope, compact }: { onOpen: (s: Scope) => void; activeScope?: Scope; compact?: boolean }) {
  const folders = useData((s) => s.folders);
  const patch = useData((s) => s.patchNote);
  const counts = useCounts();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [over, setOver] = useState<string | null>(null);
  const render = (parent: string | null, depth: number): React.ReactNode =>
    folders
      .filter((f) => f.parentId === parent)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((f) => {
        const kids = folders.some((x) => x.parentId === f.id);
        const isOpen = open[f.id] ?? true;
        const active = activeScope?.kind === "folder" && activeScope.id === f.id;
        return (
          <div key={f.id}>
            <FolderRow
              f={f} depth={depth} kids={kids} isOpen={isOpen} count={counts.byFolder[f.id] || 0} active={active} compact={compact} dropping={over === f.id}
              onToggle={() => setOpen((o) => ({ ...o, [f.id]: !isOpen }))}
              onOpen={() => onOpen({ kind: "folder", id: f.id })}
              onDragOver={(e) => { if (e.dataTransfer.types.includes("application/x-note-id")) { e.preventDefault(); setOver(f.id); } }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => { setOver(null); const id = e.dataTransfer.getData("application/x-note-id"); if (id) { patch(id, { folderId: f.id }, false); useUI.getState().toast(`Moved to ${f.name}`); } }}
            />
            {kids && isOpen && render(f.id, depth + 1)}
          </div>
        );
      });
  return <>{render(null, 0)}</>;
}

function FolderRow({ f, depth, kids, isOpen, count, active, compact, dropping, onToggle, onOpen, ...drag }: {
  f: Folder; depth: number; kids: boolean; isOpen: boolean; count: number; active?: boolean; compact?: boolean; dropping?: boolean; onToggle: () => void; onOpen: () => void;
  onDragOver: (e: React.DragEvent) => void; onDragLeave: () => void; onDrop: (e: React.DragEvent) => void;
}) {
  const lp = useLongPress((x, y) => folderMenu(f, x, y));
  return (
    <div
      {...drag}
      {...lp.handlers}
      onContextMenu={(e) => { e.preventDefault(); folderMenu(f, e.clientX, e.clientY); }}
      className={cn("flex items-center", compact ? "min-h-10" : "min-h-11", active && "rounded-r2 bg-sel", dropping && "rounded-r2 bg-accent-soft ring-1 ring-accent")}
      style={{ paddingLeft: depth * 18 }}
    >
      <button
        aria-label={isOpen ? "Collapse" : "Expand"}
        onClick={onToggle}
        className={cn("grid size-8 shrink-0 place-items-center text-ink-3", !kids && "pointer-events-none opacity-0")}
        tabIndex={kids ? 0 : -1}
      >
        <Icon icon={ChevronRight} size={15} className={cn("transition-transform duration-200", isOpen && "rotate-90")} />
      </button>
      <button onClick={() => { if (lp.fired.current) { lp.fired.current = false; return; } onOpen(); }} className="flex min-w-0 flex-1 items-center gap-3 py-1.5 pr-3 text-left">
        <span className="grid size-7 shrink-0 place-items-center rounded-r1" style={{ background: softBg(f.color), color: softVar(f.color) }}><Icon icon={folderIcon(f.icon)} size={16} /></span>
        <span className="min-w-0 flex-1 truncate text-body text-ink">{f.name}</span>
        <span className="text-sub text-ink-3 tnum">{count}</span>
      </button>
    </div>
  );
}

export function FoldersScreen() {
  const openScope = useUI((s) => s.openScope);
  const set = useUI((s) => s.set);
  const folders = useData((s) => s.folders);
  const tags = useData((s) => s.tags);
  const counts = useCounts();
  const deleteTag = useData((s) => s.deleteTag);
  const openMenu = useUI((s) => s.openMenu);
  const confirm = useUI((s) => s.confirm);
  return (
    <div className="relative h-full overflow-hidden">
      <NavBar
        showTitle={false}
        trailing={<BarGroup><IconButton icon={FolderPlus} label="New folder" variant="plain" onClick={() => set({ folderEditor: { id: null, parentId: null } })} /></BarGroup>}
      />
      <div className="edge-fade edge-top" />
      <div className="scroll-y h-full px-4" style={{ paddingTop: "calc(var(--sat) + 52px)", paddingBottom: "calc(var(--sab) + 120px)" }}>
        <h1 className="pb-4 text-largetitle font-bold tracking-tight text-ink">Folders</h1>
        <Group>
          <Row icon={Inbox} iconColor="blue" label="All Notes" value={counts.all} chevron onClick={() => openScope({ kind: "all" })} />
          <Row icon={Heart} iconColor="red" label="Favorites" value={counts.fav} chevron onClick={() => openScope({ kind: "favorites" })} />
          <Row icon={Archive} iconColor="amber" label="Archive" value={counts.arch} chevron onClick={() => openScope({ kind: "archive" })} />
          <Row icon={Trash2} iconColor="slate" label="Trash" value={counts.trash} chevron onClick={() => openScope({ kind: "trash" })} />
        </Group>
        <Group title="Folders">
          {folders.length === 0 ? (
            <Row label={<span className="text-ink-3">No folders yet</span>} />
          ) : (
            <div className="px-1.5 py-1"><FolderTree onOpen={openScope} /></div>
          )}
        </Group>
        <h3 className="px-4 pb-1.5 text-foot font-medium uppercase tracking-wide text-ink-3">Tags</h3>
        <Glass depth={1} variant="clear" className="mb-6 flex flex-wrap gap-2 rounded-r4 p-3">
          {tags.map((t) => (
            <Chip
              key={t.id}
              dot={softVar(t.color)}
              onClick={() => openScope({ kind: "tag", id: t.id })}
              onContextMenu={(e) => {
                e.preventDefault();
                openMenu(e.clientX, e.clientY, [{ label: "Delete Tag", destructive: true, onSelect: async () => { if (await confirm({ title: `Delete #${t.name}?`, message: "Notes keep their content.", confirmLabel: "Delete Tag", destructive: true })) deleteTag(t.id); } }]);
              }}
            >
              <span className="tnum">{t.name}</span><span className="text-ink-3 tnum">{counts.byTag[t.id] || 0}</span>
            </Chip>
          ))}
          {tags.length === 0 && <span className="px-1 py-1 text-sub text-ink-3">Tags you add to notes appear here.</span>}
        </Glass>
        <p className="px-4 text-center text-foot text-ink-3">Touch and hold a folder or tag for options.</p>
      </div>
    </div>
  );
}

export const FoldersIcons = { Plus, MoreHorizontal, Hash };
