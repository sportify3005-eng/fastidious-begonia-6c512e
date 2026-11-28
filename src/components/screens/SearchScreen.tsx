import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Virtuoso } from "react-virtuoso";
import { CalendarDays, CheckSquare, Clock, FolderOpen, Heart, Image as ImageIc, Lock, Pin, SearchX, Archive, Hash, X, Search } from "lucide-react";
import { useData } from "@/store/data";
import { useUI } from "@/store/ui";
import { runSearch, hasFilters, type SearchFilters } from "@/lib/query";
import { menuFor, NoteRow } from "@/components/notes/NoteItem";
import { Chip, EmptyState, SearchField } from "@/components/ui/Controls";
import { GlassButton } from "@/components/ui/Glass";
import { Icon } from "@/components/ui/Icon";
import { softVar } from "@/design/theme";

const RANGES = [["day", "Today"], ["week", "Past week"], ["month", "Past month"], ["year", "Past year"]] as const;

export function SearchScreen({ embedded, onDone }: { embedded?: boolean; onDone?: () => void }) {
  const notes = useData((s) => s.notes);
  const folders = useData((s) => s.folders);
  const tags = useData((s) => s.tags);
  const settings = useData((s) => s.settings);
  const setSettings = useData((s) => s.setSettings);
  const ui = useUI();
  const [q, setQ] = useState("");
  const [f, setF] = useState<SearchFilters>({});
  const dq = useDeferredValue(q);
  const inputRef = useRef<HTMLInputElement>(null);
  const phone = ui.layout === "phone";

  useEffect(() => { if (embedded) setTimeout(() => inputRef.current?.focus(), 80); }, [embedded]);

  const { results, total, terms } = useMemo(() => runSearch(notes, dq, f, folders), [notes, dq, f, folders]);
  const active = dq.trim().length > 0 || hasFilters(f);
  const toggle = (k: keyof SearchFilters) => setF((p) => ({ ...p, [k]: !p[k] }));

  const remember = () => {
    const t = q.trim();
    if (t) setSettings({ recentSearches: [t, ...settings.recentSearches.filter((x) => x !== t)].slice(0, 8) });
  };
  const open = (id: string) => (rect: { x: number; y: number; w: number; h: number; r?: number } | null) => {
    remember();
    onDone?.();
    ui.openNote(id, rect);
  };

  const pickFolder = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    ui.openMenu(r.left, r.bottom + 8, [{ label: "Any folder", checked: !f.folderId, onSelect: () => setF((p) => ({ ...p, folderId: null })) }, ...folders.map((x) => ({ label: x.name, checked: f.folderId === x.id, onSelect: () => setF((p) => ({ ...p, folderId: x.id })) }))]);
  };
  const pickTag = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    ui.openMenu(r.left, r.bottom + 8, [{ label: "Any tag", checked: !f.tagId, onSelect: () => setF((p) => ({ ...p, tagId: null })) }, ...tags.map((x) => ({ label: "#" + x.name, checked: f.tagId === x.id, onSelect: () => setF((p) => ({ ...p, tagId: x.id })) }))]);
  };
  const pickRange = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    ui.openMenu(r.left, r.bottom + 8, [{ label: "Any time", checked: !f.range, onSelect: () => setF((p) => ({ ...p, range: null })) }, ...RANGES.map(([k, l]) => ({ label: l, checked: f.range === k, onSelect: () => setF((p) => ({ ...p, range: k })) }))]);
  };
  const folder = f.folderId ? folders.find((x) => x.id === f.folderId) : null;
  const tag = f.tagId ? tags.find((x) => x.id === f.tagId) : null;

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 px-4" style={{ paddingTop: embedded ? 4 : "calc(var(--sat) + 16px)" }}>
        {!embedded && <h1 className="pb-3 text-largetitle font-bold tracking-tight text-ink">Search</h1>}
        <SearchField value={q} onChange={setQ} placeholder="Search notes" inputRef={inputRef} autoFocus={!phone && !embedded} onKeyDown={(e) => { if (e.key === "Enter") remember(); }} />
        <div className="scroll-x hide-scroll -mx-4 mt-3 flex gap-2 px-4 pb-3" role="group" aria-label="Filters">
          <Chip icon={Pin} active={!!f.pinned} onClick={() => toggle("pinned")}>Pinned</Chip>
          <Chip icon={Heart} active={!!f.favorite} onClick={() => toggle("favorite")}>Favorites</Chip>
          <Chip icon={CheckSquare} active={!!f.checklist} onClick={() => toggle("checklist")}>Checklists</Chip>
          <Chip icon={ImageIc} active={!!f.images} onClick={() => toggle("images")}>Images</Chip>
          <Chip icon={FolderOpen} active={!!folder} onClick={pickFolder as never}>{folder ? folder.name : "Folder"}</Chip>
          <Chip icon={Hash} active={!!tag} onClick={pickTag as never} dot={tag ? softVar(tag.color) : undefined}>{tag ? tag.name : "Tag"}</Chip>
          <Chip icon={CalendarDays} active={!!f.range} onClick={pickRange as never}>{f.range ? RANGES.find((r) => r[0] === f.range)![1] : "Date"}</Chip>
          <Chip icon={Lock} active={!!f.locked} onClick={() => toggle("locked")}>Locked</Chip>
          <Chip icon={Archive} active={!!f.archived} onClick={() => toggle("archived")}>Archived</Chip>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {!active ? (
          <div className="scroll-y h-full px-4" style={{ paddingBottom: phone ? "calc(var(--sab) + 120px)" : 24 }}>
            {settings.recentSearches.length > 0 ? (
              <>
                <div className="flex items-center justify-between pb-1 pt-1">
                  <h2 className="text-title font-semibold tracking-tight text-ink">Recent</h2>
                  <button onClick={() => setSettings({ recentSearches: [] })} className="h-8 rounded-full px-3 text-sub font-medium text-accent hover:bg-hover">Clear</button>
                </div>
                {settings.recentSearches.map((r) => (
                  <div key={r} className="flex min-h-11 items-center gap-3 border-b border-sep/60 last:border-0">
                    <button onClick={() => setQ(r)} className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left"><Icon icon={Clock} size={17} className="text-ink-3" /><span className="truncate text-body text-ink">{r}</span></button>
                    <button aria-label={`Remove ${r}`} onClick={() => setSettings({ recentSearches: settings.recentSearches.filter((x) => x !== r) })} className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-hover"><Icon icon={X} size={15} /></button>
                  </div>
                ))}
              </>
            ) : (
              <EmptyState icon={Search} title="Search your notes" text="Titles and text, instantly. Narrow it down with the filters above." />
            )}
          </div>
        ) : results.length === 0 ? (
          <div className="scroll-y h-full">
            <EmptyState icon={SearchX} title={q.trim() ? `No results for “${q.trim()}”` : "No matching notes"} text="Try fewer words, or loosen the filters." action={hasFilters(f) ? { label: "Clear Filters", onClick: () => setF({}) } : undefined} />
            {hasFilters(f) && <div className="hidden"><GlassButton>.</GlassButton></div>}
          </div>
        ) : (
          <Virtuoso
            style={{ height: "100%" }}
            data={results}
            increaseViewportBy={400}
            computeItemKey={(_, r) => r.note.id}
            components={{
              Header: () => <div className="px-5 pb-2 text-foot text-ink-3 tnum">{total.toLocaleString()} {total === 1 ? "result" : "results"}{total > results.length ? ` · showing ${results.length}` : ""}</div>,
              Footer: () => <div style={{ height: phone ? "calc(var(--sab) + 120px)" : 24 }} />,
            }}
            itemContent={(_, r) => (
              <NoteRow
                note={r.note}
                terms={terms}
                onOpen={open(r.note.id)}
                onMenu={(x, y) => menuFor(r.note, x, y)}
              />
            )}
          />
        )}
      </div>
    </div>
  );
}
