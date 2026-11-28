import { useState } from "react";
import { Archive, FilePlus2, FolderPlus, Heart, Inbox, PanelLeftClose, Plus, Search, SlidersHorizontal, Trash2, WifiOff, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";
import { useUI } from "@/store/ui";
import { useData } from "@/store/data";
import { softVar } from "@/design/theme";
import { createAndOpen } from "@/lib/actions";
import { modKey } from "@/lib/hooks";
import { Glass, GlassButton, IconButton } from "@/components/ui/Glass";
import { Icon } from "@/components/ui/Icon";
import { FolderTree, useCounts } from "@/components/screens/FoldersScreen";
import type { Scope } from "@/types";

function NavItem({ icon, label, count, active, onClick, dot, drop }: { icon?: LucideIcon; label: string; count?: number; active?: boolean; onClick: () => void; dot?: string; drop?: (id: string) => void }) {
  const [over, setOver] = useState(false);
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      onDragOver={(e) => { if (drop && e.dataTransfer.types.includes("application/x-note-id")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { setOver(false); const id = e.dataTransfer.getData("application/x-note-id"); if (id) drop?.(id); }}
      className={cn("flex min-h-10 w-full items-center gap-3 rounded-r2 px-3 text-left text-body transition-colors hover:bg-hover", active ? "bg-sel font-medium text-ink" : "text-ink", over && "bg-accent-soft ring-1 ring-accent")}
    >
      {icon && <Icon icon={icon} size={18} className={active ? "text-accent" : "text-ink-2"} />}
      {dot && <span className="ml-1 size-2.5 rounded-full" style={{ background: dot }} />}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && <span className="text-sub text-ink-3 tnum">{count}</span>}
    </button>
  );
}

export function Sidebar({ overlay }: { overlay?: boolean }) {
  const ui = useUI();
  const tags = useData((s) => s.tags);
  const counts = useCounts();
  const patch = useData((s) => s.patchNote);
  const scope = ui.scope;
  const is = (k: Scope["kind"], id?: string) => scope.kind === k && (!id || (scope as { id?: string }).id === id);
  const go = (s: Scope) => ui.openScope(s);
  return (
    <Glass depth={2} lens className="flex h-full w-[264px] flex-col rounded-r5" role="navigation" aria-label="Sidebar">
      <div className="flex items-center justify-between px-4 pb-2 pt-4">
        <span className="text-title font-bold tracking-tight text-ink">Folio</span>
        {!overlay && <IconButton icon={PanelLeftClose} label="Hide sidebar" size={32} variant="plain" onClick={() => ui.set({ sidebarHidden: true })} />}
      </div>
      <div className="flex gap-2 px-3 pb-3">
        <GlassButton variant="tinted" icon={Plus} className="flex-1" onClick={() => createAndOpen()}>New Note</GlassButton>
        <IconButton icon={Zap} label="Quick capture" variant="glass" size={36} className="!size-9" onClick={() => ui.set({ captureOpen: true })} />
      </div>
      <div className="scroll-y min-h-0 flex-1 px-2 pb-2">
        <NavItem icon={Search} label="Search" count={undefined} onClick={() => ui.set({ searchOpen: true })} />
        <div className="my-2 h-px bg-sep" />
        <NavItem icon={Inbox} label="All Notes" count={counts.all} active={is("all")} onClick={() => go({ kind: "all" })} />
        <NavItem icon={Heart} label="Favorites" count={counts.fav} active={is("favorites")} onClick={() => go({ kind: "favorites" })} />
        <NavItem icon={Archive} label="Archive" count={counts.arch} active={is("archive")} onClick={() => go({ kind: "archive" })} />
        <NavItem icon={Trash2} label="Trash" count={counts.trash} active={is("trash")} onClick={() => go({ kind: "trash" })} />
        <div className="mb-1 mt-4 flex items-center justify-between px-3">
          <h3 className="text-foot font-medium uppercase tracking-wide text-ink-3">Folders</h3>
          <button aria-label="New folder" onClick={() => ui.set({ folderEditor: { id: null, parentId: null } })} className="grid size-7 place-items-center rounded-full text-ink-3 hover:bg-hover"><Icon icon={FolderPlus} size={16} /></button>
        </div>
        <FolderTree onOpen={go} activeScope={scope} compact />
        {tags.length > 0 && <h3 className="mb-1 mt-4 px-3 text-foot font-medium uppercase tracking-wide text-ink-3">Tags</h3>}
        {tags.map((t) => (
          <NavItem key={t.id} label={t.name} dot={softVar(t.color)} count={counts.byTag[t.id] || 0} active={is("tag", t.id)} onClick={() => go({ kind: "tag", id: t.id })} drop={(id) => { const n = useData.getState().byId[id]; if (n) patch(id, { tags: [...new Set([...n.tags, t.id])] }, false); }} />
        ))}
      </div>
      <div className="border-t border-sep/70 p-2">
        <NavItem icon={FilePlus2} label="Templates" onClick={() => ui.set({ templatesOpen: true })} />
        <NavItem icon={SlidersHorizontal} label="Settings" count={undefined} onClick={() => ui.set({ settingsOpen: true })} />
        <div className="flex items-center justify-between px-3 pt-1 text-cap text-ink-3">
          <span className="flex items-center gap-1.5">{!ui.online && <><Icon icon={WifiOff} size={12} />Offline</>}</span>
          <span className="tnum">{modKey} N new · {modKey} K search</span>
        </div>
      </div>
    </Glass>
  );
}
