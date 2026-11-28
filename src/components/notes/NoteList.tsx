import { useEffect, useMemo, useRef, useState } from "react";
import { Virtuoso, VirtuosoGrid } from "react-virtuoso";
import { motion, AnimatePresence } from "framer-motion";
import { Archive, ArchiveRestore, ArrowDownUp, ChevronLeft, CheckCircle2, FilePlus2, FolderInput, LayoutGrid, LayoutList, List, MoreHorizontal, PanelLeft, Pin, PinOff, Plus, RotateCcw, Search, Trash2, Upload, Zap, ListChecks, Folder as FolderIc } from "lucide-react";
import type { Rect, Scope } from "@/types";
import { cn } from "@/utils/cn";
import { SPRING } from "@/design/tokens";
import { softVar } from "@/design/theme";
import { useData } from "@/store/data";
import { useUI, type MenuItem } from "@/store/ui";
import { scopePredicate, scopeTitle, sortNotes } from "@/lib/query";
import { archiveNotes, createAndOpen, deleteForeverConfirm, restoreFromTrash, trashNotes } from "@/lib/actions";
import { haptic } from "@/lib/haptics";
import { NavBar, BarGroup } from "@/components/chrome/NavBar";
import { FAB, Glass, IconButton } from "@/components/ui/Glass";
import { EmptyState, SectionTitle } from "@/components/ui/Controls";
import { Icon, folderIcon } from "@/components/ui/Icon";
import { NoteGridCard, NoteRow, PinnedCard, menuFor } from "./NoteItem";
import { Archive as ArchiveIc, Inbox, Heart } from "lucide-react";

const ic = (I: Parameters<typeof Icon>[0]["icon"]) => <Icon icon={I} size={17} />;

export function useViewMenu(scope: Scope) {
  const settings = useData((s) => s.settings);
  const setSettings = useData((s) => s.setSettings);
  const folders = useData((s) => s.folders);
  const openMenu = useUI((s) => s.openMenu);
  return (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const items: MenuItem[] = [
      { header: "View" },
      { label: "List", icon: ic(LayoutList), checked: settings.viewMode === "list", onSelect: () => setSettings({ viewMode: "list" }) },
      { label: "Compact", icon: ic(List), checked: settings.viewMode === "compact", onSelect: () => setSettings({ viewMode: "compact" }) },
      { label: "Grid", icon: ic(LayoutGrid), checked: settings.viewMode === "grid", onSelect: () => setSettings({ viewMode: "grid" }) },
      { separator: true },
      { header: "Sort by" },
      { label: "Date Edited", checked: settings.sortBy === "updated", onSelect: () => setSettings({ sortBy: "updated" }) },
      { label: "Date Created", checked: settings.sortBy === "created", onSelect: () => setSettings({ sortBy: "created" }) },
      { label: "Title", checked: settings.sortBy === "title", onSelect: () => setSettings({ sortBy: "title" }) },
      { separator: true },
      { label: settings.sortDir === "desc" ? "Newest First" : "Oldest First", icon: ic(ArrowDownUp), onSelect: () => setSettings({ sortDir: settings.sortDir === "desc" ? "asc" : "desc" }) },
    ];
    void scope; void folders;
    openMenu(r.right, r.bottom + 8, items, "right");
  };
}

function useMoreMenu(scope: Scope, hasNotes: boolean) {
  const openMenu = useUI((s) => s.openMenu);
  const set = useUI((s) => s.set);
  const emptyTrash = useData((s) => s.emptyTrash);
  const confirm = useUI((s) => s.confirm);
  const importFiles = useData((s) => s.importFiles);
  const toast = useUI((s) => s.toast);
  return (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const items: MenuItem[] = [
      { label: "Select Notes", icon: ic(CheckCircle2), disabled: !hasNotes, onSelect: () => set({ selecting: true, selected: [] }) },
    ];
    if (scope.kind === "trash")
      items.push({ separator: true }, {
        label: "Empty Trash", icon: ic(Trash2), destructive: true, disabled: !hasNotes,
        onSelect: async () => { if (await confirm({ title: "Empty Trash?", message: "All notes in Trash will be deleted permanently.", confirmLabel: "Empty Trash", destructive: true })) { emptyTrash(); toast("Trash emptied"); } },
      });
    else if (scope.kind !== "archive")
      items.push(
        { label: "New from Template…", icon: ic(FilePlus2), onSelect: () => set({ templatesOpen: true }) },
        { label: "Import Markdown or Text…", icon: ic(Upload), onSelect: () => {
          const i = document.createElement("input");
          i.type = "file"; i.multiple = true; i.accept = ".md,.markdown,.txt,text/plain,text/markdown";
          i.onchange = async () => { const n = await importFiles([...(i.files ?? [])]); if (n) toast(`Imported ${n} ${n === 1 ? "note" : "notes"}`); };
          i.click();
        } }
      );
    openMenu(r.right, r.bottom + 8, items, "right");
  };
}

function FolderTiles() {
  const folders = useData((s) => s.folders);
  const notes = useData((s) => s.notes);
  const openScope = useUI((s) => s.openScope);
  const setTab = useUI((s) => s.setTab);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const n of notes) if (n.folderId && !n.trashedAt && !n.archived) c[n.folderId] = (c[n.folderId] || 0) + 1;
    return c;
  }, [notes]);
  const root = folders.filter((f) => !f.parentId);
  const total = useMemo(() => notes.filter((n) => !n.trashedAt && !n.archived).length, [notes]);
  const favs = useMemo(() => notes.filter((n) => !n.trashedAt && !n.archived && n.favorite).length, [notes]);
  const tiles: { key: string; name: string; count: number; icon: typeof FolderIc; color: string; onClick: () => void; drop?: string }[] = [
    { key: "fav", name: "Favorites", count: favs, icon: Heart, color: "red", onClick: () => openScope({ kind: "favorites" }) },
    ...root.map((f) => ({ key: f.id, name: f.name, count: counts[f.id] || 0, icon: folderIcon(f.icon), color: f.color, onClick: () => openScope({ kind: "folder", id: f.id }), drop: f.id })),
  ];
  void total;
  return (
    <div className="scroll-x hide-scroll flex gap-2.5 px-4 pb-1">
      {tiles.map((t) => (
        <DropTile key={t.key} t={t} />
      ))}
      <button onClick={() => setTab("folders")} className="glass glass-1 glass-clear glass-press flex h-[72px] w-[72px] shrink-0 snap-start flex-col items-center justify-center gap-1 rounded-r3 text-cap font-medium text-ink-2" aria-label="All folders">
        <Icon icon={Plus} size={18} />
        More
      </button>
    </div>
  );
}

function DropTile({ t }: { t: { name: string; count: number; icon: typeof FolderIc; color: string; onClick: () => void; drop?: string } }) {
  const [over, setOver] = useState(false);
  const patch = useData((s) => s.patchNote);
  return (
    <button
      onClick={t.onClick}
      onDragOver={(e) => { if (t.drop && e.dataTransfer.types.includes("application/x-note-id")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { setOver(false); const id = e.dataTransfer.getData("application/x-note-id"); if (id && t.drop) patch(id, { folderId: t.drop }, false); }}
      className={cn("glass glass-1 glass-clear glass-press flex h-[72px] w-[132px] shrink-0 snap-start flex-col justify-between rounded-r3 p-3 text-left", over && "ring-2 ring-accent")}
    >
      <Icon icon={t.icon} size={20} style={{ color: softVar(t.color) }} />
      <span className="absolute right-3 top-3 text-foot text-ink-3 tnum">{t.count}</span>
      <span className="truncate text-sub font-semibold text-ink">{t.name}</span>
    </button>
  );
}

export function NoteList({ scope, variant }: { scope: Scope; variant: "home" | "page" | "pane" }) {
  const notes = useData((s) => s.notes);
  const folders = useData((s) => s.folders);
  const tags = useData((s) => s.tags);
  const settings = useData((s) => s.settings);
  const trashDays = settings.trashDays;
  const ui = useUI();
  const [scrolled, setScrolled] = useState(false);
  const scroller = useRef<HTMLElement | null>(null);
  const viewMenu = useViewMenu(scope);

  const all = useMemo(() => {
    const pred = scopePredicate(scope, folders);
    return sortNotes(notes.filter(pred), settings.sortBy, settings.sortDir, scope.kind !== "all" && scope.kind !== "trash" && scope.kind !== "archive");
  }, [notes, scope, folders, settings.sortBy, settings.sortDir]);
  const pinned = useMemo(() => (scope.kind === "all" ? all.filter((n) => n.pinned) : []), [all, scope]);
  const rest = useMemo(() => (scope.kind === "all" ? all.filter((n) => !n.pinned) : all), [all, scope]);
  const moreMenu = useMoreMenu(scope, all.length > 0);
  const title = scope.kind === "all" && variant === "home" ? "Notes" : scopeTitle(scope, folders, tags);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const on = () => setScrolled(el.scrollTop > 44);
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  });

  const phone = ui.layout === "phone";
  const mode = settings.viewMode;
  const selecting = ui.selecting;
  const open = (id: string) => (rect: Rect | null) => ui.openNote(id, rect);
  const itemProps = (n: (typeof all)[number]) => ({
    note: n,
    selecting,
    selected: ui.selected.includes(n.id),
    active: !phone && ui.noteId === n.id,
    onOpen: open(n.id),
    onToggle: () => ui.toggleSelect(n.id),
    onMenu: (x: number, y: number) => menuFor(n, x, y, () => ui.set({ selecting: true, selected: [n.id] })),
  });

  const fabRef = useRef<HTMLButtonElement>(null);
  const fabTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const newMenu = (x: number, y: number) =>
    ui.openMenu(x, y, [
      { label: "New Note", icon: ic(Plus), onSelect: () => createAndOpen({ folderId: scope.kind === "folder" ? scope.id : undefined }) },
      { label: "New Checklist", icon: ic(ListChecks), onSelect: () => createAndOpen({ html: '<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p></p></li></ul>', folderId: scope.kind === "folder" ? scope.id : undefined }) },
      { label: "From Template…", icon: ic(FilePlus2), onSelect: () => ui.set({ templatesOpen: true }) },
      { label: "Quick Capture", icon: ic(Zap), onSelect: () => ui.set({ captureOpen: true }) },
    ]);
  const canCreate = scope.kind !== "trash" && scope.kind !== "archive";
  const newNote = () => {
    const b = fabRef.current?.getBoundingClientRect();
    createAndOpen({ origin: b ? { x: b.left, y: b.top, w: b.width, h: b.height, r: 26 } : null, folderId: scope.kind === "folder" ? scope.id : undefined });
  };

  const sectionPad = phone ? "calc(var(--sat) + 52px)" : "12px";

  const Header = (
    <div style={{ paddingTop: sectionPad }}>
      {variant === "pane" ? (
        <div className="flex items-center gap-1 px-3 pb-2">
          {(ui.layout === "tablet" || ui.sidebarHidden) && (
            <IconButton icon={PanelLeft} label="Sidebar" variant="plain" onClick={() => (ui.layout === "tablet" ? ui.set({ sidebarOpen: true }) : ui.set({ sidebarHidden: false }))} />
          )}
          <h1 className="min-w-0 flex-1 truncate px-1 text-largetitle font-bold tracking-tight text-ink">{title}</h1>
          <IconButton icon={ArrowDownUp} label="View and sort" variant="plain" onClick={viewMenu} />
          <IconButton icon={MoreHorizontal} label="More" variant="plain" onClick={moreMenu} />
          {canCreate && <IconButton icon={Plus} label="New note" variant="tinted" onClick={() => createAndOpen({ folderId: scope.kind === "folder" ? scope.id : undefined })} />}
        </div>
      ) : (
        <h1 className="px-4 pb-1 text-largetitle font-bold tracking-tight text-ink">{title}</h1>
      )}
      {(variant === "home" || variant === "pane") && scope.kind === "all" && (
        <div className="px-4 pb-3 pt-1">
          <button onClick={() => ui.set(phone ? { tab: "search" } : { searchOpen: true })} className="glass glass-1 glass-press flex h-10 w-full items-center gap-2 rounded-full px-3.5 text-left text-body text-ink-3" aria-label="Search notes">
            <Icon icon={Search} size={17} />
            <span className="flex-1">Search</span>
            {!phone && <kbd className="rounded-md bg-sel px-1.5 py-0.5 text-cap text-ink-2">⌘K</kbd>}
          </button>
        </div>
      )}
      {variant === "page" && <div className="px-4 pb-2 text-sub text-ink-3 tnum">{all.length} {all.length === 1 ? "note" : "notes"}</div>}
      {scope.kind === "trash" && (
        <div className="px-4 pb-3">
          <Glass depth={1} variant="clear" className="rounded-r3 px-4 py-3 text-sub text-ink-2">
            {trashDays > 0 ? `Notes are deleted permanently after ${trashDays} days.` : "Notes stay in Trash until you delete them."}
          </Glass>
        </div>
      )}
      {variant === "home" && scope.kind === "all" && (
        <>
          <SectionTitle>Folders</SectionTitle>
          <FolderTiles />
        </>
      )}
      {pinned.length > 0 && (
        <>
          <SectionTitle>Pinned</SectionTitle>
          <div className="scroll-x hide-scroll flex gap-2.5 px-4 pb-1">{pinned.map((n) => <PinnedCard key={n.id} note={n} active={!phone && ui.noteId === n.id} onOpen={open(n.id)} onMenu={(x, y) => menuFor(n, x, y, () => ui.set({ selecting: true, selected: [n.id] }))} />)}</div>
        </>
      )}
      {scope.kind === "all" && (pinned.length > 0 || variant === "home") && rest.length > 0 && <SectionTitle>Recent</SectionTitle>}
      {all.length === 0 && (
        <EmptyState
          icon={scope.kind === "trash" ? Trash2 : scope.kind === "archive" ? ArchiveIc : scope.kind === "favorites" ? Heart : Inbox}
          title={scope.kind === "trash" ? "Trash is empty" : scope.kind === "archive" ? "Nothing archived" : scope.kind === "favorites" ? "No favorites yet" : scope.kind === "all" ? "No notes yet" : "Nothing here"}
          text={scope.kind === "trash" ? "Deleted notes appear here for a while." : scope.kind === "archive" ? "Archive notes to tidy up without deleting." : scope.kind === "favorites" ? "Favorite a note to keep it close." : "Start with a blank page."}
          action={canCreate && scope.kind !== "favorites" ? { label: "New Note", onClick: () => createAndOpen({ folderId: scope.kind === "folder" ? scope.id : undefined }) } : undefined}
        />
      )}
    </div>
  );

  const Footer = (
    <div style={{ height: phone ? (variant === "home" ? "calc(var(--sab) + 140px)" : "calc(var(--sab) + 110px)") : 56 }} className="pt-4 text-center text-foot text-ink-3 tnum">
      {all.length > 0 && `${all.length.toLocaleString()} ${all.length === 1 ? "note" : "notes"}`}
    </div>
  );

  const navTrailing = (
    <BarGroup>
      <IconButton icon={ArrowDownUp} label="View and sort" variant="plain" onClick={viewMenu} />
      <IconButton icon={MoreHorizontal} label="More" variant="plain" onClick={moreMenu} />
    </BarGroup>
  );

  return (
    <div className="@container relative h-full overflow-hidden">
      {variant !== "pane" && (
        <>
          <NavBar
            title={selecting ? `${ui.selected.length} selected` : title}
            showTitle={scrolled || selecting}
            leading={variant === "page" ? <BarGroup><IconButton icon={ChevronLeft} label="Back" variant="plain" onClick={() => ui.back()} /></BarGroup> : undefined}
            trailing={selecting ? <BarGroup><button className="h-11 px-4 text-sub font-semibold text-accent" onClick={ui.endSelect}>Done</button></BarGroup> : navTrailing}
          />
          <div className="edge-fade edge-top" />
        </>
      )}
      {variant === "pane" && selecting && (
        <div className="absolute inset-x-0 top-0 z-30 flex justify-end p-3"><BarGroup><button className="h-11 px-4 text-sub font-semibold text-accent" onClick={ui.endSelect}>Done</button></BarGroup></div>
      )}

      {phone && <div className="edge-fade edge-bottom" />}
      {mode === "grid" ? (
        <VirtuosoGrid
          style={{ height: "100%" }}
          scrollerRef={(r) => { scroller.current = r as HTMLElement; }}
          data={rest}
          overscan={300}
          computeItemKey={(_, n) => n.id}
          listClassName="grid grid-cols-2 @lg:grid-cols-3 @3xl:grid-cols-4 gap-3 px-4"
          components={{ Header: () => Header, Footer: () => Footer }}
          itemContent={(_, n) => <NoteGridCard {...itemProps(n)} />}
        />
      ) : (
        <Virtuoso
          style={{ height: "100%" }}
          scrollerRef={(r) => { scroller.current = r as HTMLElement; }}
          data={rest}
          increaseViewportBy={500}
          computeItemKey={(_, n) => n.id}
          components={{ Header: () => Header, Footer: () => Footer }}
          itemContent={(_, n) => <NoteRow {...itemProps(n)} compact={mode === "compact"} />}
        />
      )}

      {phone && canCreate && !selecting && (
        <div className="pointer-events-none absolute right-4 z-30" style={{ bottom: variant === "home" ? "calc(max(var(--sab), 12px) + 56px + 14px)" : "calc(max(var(--sab), 12px) + 8px)" }}>
          <div className="pointer-events-auto">
            <FAB
              ref={fabRef}
              label="New note"
              onClick={() => { if (fabTimer.current === undefined) newNote(); fabTimer.current = undefined; }}
              onContextMenu={(e) => { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); newMenu(r.right, r.top - 8); }}
              onPointerDown={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                fabTimer.current = undefined;
                const t = setTimeout(() => { fabTimer.current = t; haptic("medium"); newMenu(r.right, r.top - 190); }, 480);
                (e.currentTarget as HTMLElement).dataset.t = String(t);
              }}
              onPointerUp={() => { const el = fabRef.current; if (el?.dataset.t) clearTimeout(Number(el.dataset.t)); setTimeout(() => (fabTimer.current = undefined), 50); }}
            />
          </div>
        </div>
      )}

      <AnimatePresence>
        {selecting && (
          <motion.div
            initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={SPRING.soft}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex justify-center px-4"
            style={{ paddingBottom: "max(var(--sab), 12px)" }}
          >
            <SelectionBar scope={scope} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SelectionBar({ scope }: { scope: Scope }) {
  const selected = useUI((s) => s.selected);
  const endSelect = useUI((s) => s.endSelect);
  const set = useUI((s) => s.set);
  const byId = useData((s) => s.byId);
  const batch = useData((s) => s.batch);
  const none = selected.length === 0;
  const allPinned = selected.length > 0 && selected.every((i) => byId[i]?.pinned);
  const btn = (icon: typeof Pin, label: string, fn: () => void, danger?: boolean) => (
    <button key={label} disabled={none} onClick={() => { haptic("light"); fn(); }} aria-label={label} className={cn("flex h-12 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-cap font-medium disabled:opacity-35", danger ? "text-danger" : "text-ink")}>
      <Icon icon={icon} size={20} />
      {label}
    </button>
  );
  return (
    <Glass depth={2} lens className="pointer-events-auto flex h-14 w-full max-w-[400px] items-center rounded-full px-2">
      {scope.kind === "trash" ? (
        <>
          {btn(RotateCcw, "Restore", () => { restoreFromTrash(selected); endSelect(); })}
          {btn(Trash2, "Delete", async () => { if (await deleteForeverConfirm(selected)) endSelect(); }, true)}
        </>
      ) : (
        <>
          {btn(allPinned ? PinOff : Pin, allPinned ? "Unpin" : "Pin", () => { batch(selected, { type: "pin", value: !allPinned }); endSelect(); })}
          {btn(FolderInput, "Move", () => set({ moveIds: selected }))}
          {btn(scope.kind === "archive" ? ArchiveRestore : Archive, scope.kind === "archive" ? "Restore" : "Archive", () => { archiveNotes(selected, scope.kind !== "archive"); endSelect(); })}
          {btn(Trash2, "Delete", () => { trashNotes(selected); endSelect(); }, true)}
        </>
      )}
    </Glass>
  );
}
