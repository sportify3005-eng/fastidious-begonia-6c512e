import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, ChevronLeft, CircleHelp, Database, Download, Fingerprint, Info, Keyboard, Lock, Palette, PenLine, ShieldCheck, Upload, Trash2, Zap, HardDrive, ChevronDown } from "lucide-react";
import { useData } from "@/store/data";
import { useUI } from "@/store/ui";
import { ACCENTS, THEMES, auditTheme, resolveMode } from "@/design/theme";
import { FONT_FAMILIES, type FontKey } from "@/design/tokens";
import { NavBar, BarGroup } from "@/components/chrome/NavBar";
import { IconButton, Glass, GlassButton } from "@/components/ui/Glass";
import { Group, Row, Segmented, Slider, Toggle } from "@/components/ui/Controls";
import { Icon } from "@/components/ui/Icon";
import { AccentRow, ThemeGrid } from "./ThemePicker";
import { ShortcutList } from "@/components/sheets/Sheets";
import { estimateStorage } from "@/lib/db";
import { download, readFile } from "@/lib/exporters";
import { htmlToMarkdown } from "@/lib/markdown";
import { displayTitle, formatBytes } from "@/lib/text";
import { fullDate } from "@/lib/format";
import { biometricsAvailable, registerBiometric } from "@/lib/security";
import { cn } from "@/utils/cn";

type Page = "root" | "appearance" | "editor" | "security" | "reminders" | "data" | "shortcuts" | "help" | "about";
const TITLES: Record<Page, string> = { root: "Settings", appearance: "Appearance", editor: "Editor", security: "Security", reminders: "Reminders", data: "Data & Storage", shortcuts: "Keyboard Shortcuts", help: "Help", about: "About" };

export function Settings({ embedded }: { embedded?: boolean }) {
  const [page, setPage] = useState<Page>("root");
  const [scrolled, setScrolled] = useState(false);
  const body: Record<Page, ReactNode> = {
    root: <Root go={setPage} />, appearance: <Appearance />, editor: <EditorPage />, security: <Security />, reminders: <Reminders />, data: <DataPage />, shortcuts: <ShortcutList />, help: <Help />, about: <About />,
  };
  const content = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={page} initial={{ opacity: 0, x: page === "root" ? -14 : 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: page === "root" ? 14 : -14 }} transition={{ duration: 0.18 }}>
        {body[page]}
      </motion.div>
    </AnimatePresence>
  );
  if (embedded)
    return (
      <div>
        {page !== "root" && (
          <GlassButton variant="clear" className="mb-3 !px-2" onClick={() => setPage("root")}><Icon icon={ChevronLeft} size={18} />Settings</GlassButton>
        )}
        {page !== "root" && <h1 className="px-1 pb-3 text-largetitle font-bold tracking-tight text-ink">{TITLES[page]}</h1>}
        {content}
      </div>
    );
  return (
    <div className="relative h-full overflow-hidden">
      <NavBar title={TITLES[page]} showTitle={scrolled} leading={page !== "root" ? <BarGroup><IconButton icon={ChevronLeft} label="Back" variant="plain" onClick={() => setPage("root")} /></BarGroup> : undefined} />
      <div className="edge-fade edge-top" />
      <div className="scroll-y h-full px-4" onScroll={(e) => setScrolled((e.target as HTMLElement).scrollTop > 40)} style={{ paddingTop: "calc(var(--sat) + 52px)", paddingBottom: "calc(var(--sab) + 120px)" }}>
        <h1 className="pb-4 text-largetitle font-bold tracking-tight text-ink">{TITLES[page]}</h1>
        {content}
      </div>
    </div>
  );
}

function Root({ go }: { go: (p: Page) => void }) {
  const s = useData((x) => x.settings);
  return (
    <>
      <Group>
        <Row icon={Palette} iconColor="blue" label="Appearance" value={`${THEMES.find((t) => t.id === s.themeId)?.name}`} chevron onClick={() => go("appearance")} />
        <Row icon={PenLine} iconColor="teal" label="Editor" chevron onClick={() => go("editor")} />
        <Row icon={Lock} iconColor="slate" label="Security" value={s.passcodeHash ? "On" : "Off"} chevron onClick={() => go("security")} />
        <Row icon={Bell} iconColor="amber" label="Reminders" chevron onClick={() => go("reminders")} />
        <Row icon={Database} iconColor="green" label="Data & Storage" chevron onClick={() => go("data")} />
      </Group>
      <Group>
        <Row icon={Keyboard} iconColor="plum" label="Keyboard Shortcuts" chevron onClick={() => go("shortcuts")} />
        <Row icon={CircleHelp} iconColor="orange" label="Help" chevron onClick={() => go("help")} />
        <Row icon={Info} iconColor="slate" label="About" chevron onClick={() => go("about")} />
      </Group>
    </>
  );
}

function Appearance() {
  const s = useData((x) => x.settings);
  const set = useData((x) => x.setSettings);
  return (
    <>
      <div className="mb-5"><Segmented className="w-full" label="Appearance" value={s.appearance} onChange={(v) => set({ appearance: v })} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]} /></div>
      <Group title="Theme" footer="Sets the atmosphere: background, ambient light and glass tint.">
        <div className="p-3.5"><ThemeGrid /></div>
      </Group>
      <Group title="Accent" footer="Used for selection, links, toggles and the primary action. Always checked for contrast.">
        <div className="px-3 py-3"><AccentRow /></div>
      </Group>
      <Group title="Text">
        <div className="px-4 py-3">
          <Segmented className="w-full" label="Font" value={s.font} onChange={(v: FontKey) => set({ font: v })} options={[{ value: "system", label: "Sans" }, { value: "serif", label: "Serif" }, { value: "rounded", label: "Round" }, { value: "mono", label: "Mono" }]} />
        </div>
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-sub text-ink-2">A</span>
            <Slider label="Text size" min={0.85} max={1.3} step={0.05} value={s.fontScale} onChange={(v) => set({ fontScale: v })} />
            <span className="text-title text-ink-2">A</span>
          </div>
          <p className="mt-1 text-center text-foot text-ink-3 tnum" style={{ fontFamily: FONT_FAMILIES[s.font] }}>{Math.round(s.fontScale * 100)}% · The quick brown fox</p>
        </div>
        <div className="px-4 py-3"><Segmented className="w-full" label="Density" value={s.density} onChange={(v) => set({ density: v })} options={[{ value: "comfortable", label: "Comfortable" }, { value: "compact", label: "Compact" }]} /></div>
      </Group>
      <Group title="Accessibility" footer="Reduce Transparency swaps glass for solid, high-contrast surfaces.">
        <Row label="Reduce transparency" right={<Toggle label="Reduce transparency" checked={s.reduceTransparency} onChange={(v) => set({ reduceTransparency: v })} />} />
        <Row label="Reduce motion" right={<Toggle label="Reduce motion" checked={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })} />} />
        <Row label="Haptic feedback" right={<Toggle label="Haptic feedback" checked={s.haptics} onChange={(v) => set({ haptics: v })} />} />
      </Group>
    </>
  );
}

function EditorPage() {
  const s = useData((x) => x.settings);
  const set = useData((x) => x.setSettings);
  const folders = useData((x) => x.folders);
  const openMenu = useUI((x) => x.openMenu);
  const def = folders.find((f) => f.id === s.defaultFolderId);
  return (
    <>
      <Group title="Writing">
        <div className="px-4 py-3">
          <div className="mb-2 text-body text-ink">Note text size</div>
          <div className="flex items-center gap-3"><span className="text-sub text-ink-2">A</span><Slider label="Note text size" min={0.85} max={1.4} step={0.05} value={s.editorFontScale} onChange={(v) => set({ editorFontScale: v })} /><span className="text-title text-ink-2">A</span></div>
        </div>
        <div className="px-4 py-3"><div className="mb-2 text-body text-ink">New notes start with</div><Segmented className="w-full" label="Start with" value={s.startWith} onChange={(v) => set({ startWith: v })} options={[{ value: "title", label: "Title" }, { value: "body", label: "Body" }]} /></div>
        <Row className="relative">
          <button
            className="absolute inset-0"
            aria-label="Choose default folder"
            onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); openMenu(r.right - 16, r.bottom - 8, [{ label: "None", checked: !s.defaultFolderId, onSelect: () => set({ defaultFolderId: null }) }, ...folders.map((f) => ({ label: f.name, checked: f.id === s.defaultFolderId, onSelect: () => set({ defaultFolderId: f.id }) }))], "right"); }}
          />
          <span className="min-w-0 flex-1 text-left text-body text-ink">Default folder</span>
          <span className="text-sub text-ink-2">{def?.name ?? "None"}</span>
          <Icon icon={ChevronDown} size={16} className="text-ink-3" />
        </Row>
      </Group>
      <Group title="Display">
        <Row label="Word and character count" right={<Toggle label="Show counts" checked={s.showCounts} onChange={(v) => set({ showCounts: v })} />} />
        <Row label="Spell check" right={<Toggle label="Spell check" checked={s.spellcheck} onChange={(v) => set({ spellcheck: v })} />} />
      </Group>
    </>
  );
}

function Security() {
  const s = useData((x) => x.settings);
  const set = useData((x) => x.setSettings);
  const ui = useUI();
  const [bio, setBio] = useState(false);
  useEffect(() => { biometricsAvailable().then(setBio); }, []);
  const hasPass = !!s.passcodeHash;
  const AUTOLOCK: [number, string][] = [[0, "Immediately"], [60, "After 1 minute"], [300, "After 5 minutes"], [900, "After 15 minutes"]];
  return (
    <>
      <Group title="Passcode" footer="Your passcode protects the app and locked notes. It never leaves this device.">
        {!hasPass ? (
          <Row icon={Lock} iconColor="blue" label="Set passcode" chevron onClick={() => ui.set({ passcodeSetup: {} })} />
        ) : (
          <>
            <Row icon={Lock} iconColor="blue" label="Change passcode" chevron onClick={() => ui.set({ unlockPrompt: { noteId: null, onDone: () => ui.set({ passcodeSetup: {} }) } })} />
            <Row label="Turn off passcode" destructive onClick={() => ui.set({ unlockPrompt: { noteId: null, onDone: () => { set({ passcodeHash: null, passcodeSalt: null, biometricId: null }); ui.toast("Passcode turned off"); } } })} />
          </>
        )}
      </Group>
      {hasPass && (
        <Group title="App lock">
          <Row label="Lock on launch" right={<Toggle label="Lock on launch" checked={s.lockOnLaunch} onChange={(v) => set({ lockOnLaunch: v })} />} />
          <Row className="relative">
            <button className="absolute inset-0" aria-label="Auto-lock delay" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); ui.openMenu(r.right - 16, r.bottom - 8, AUTOLOCK.map(([v, l]) => ({ label: l, checked: s.autoLockSec === v, onSelect: () => set({ autoLockSec: v }) })), "right"); }} />
            <span className="min-w-0 flex-1 text-left text-body text-ink">Auto-lock</span>
            <span className="text-sub text-ink-2">{AUTOLOCK.find((a) => a[0] === s.autoLockSec)?.[1]}</span>
            <Icon icon={ChevronDown} size={16} className="text-ink-3" />
          </Row>
          {bio && (
            <Row icon={Fingerprint} iconColor="green" label="Face ID / Touch ID / Windows Hello" right={<Toggle label="Biometric unlock" checked={!!s.biometricId} onChange={async (v) => {
              if (!v) return set({ biometricId: null });
              const id = await registerBiometric();
              if (id) { set({ biometricId: id }); ui.toast("Biometric unlock on"); } else ui.toast("Couldn’t set up biometrics");
            }} />} />
          )}
          <Row label="Lock now" onClick={() => ui.set({ appLocked: true })} />
        </Group>
      )}
      <Group title="Locked notes">
        <Row label="Hide previews" right={<Toggle label="Hide previews of locked notes" checked={s.hideLockedPreviews} onChange={(v) => set({ hideLockedPreviews: v })} />} />
      </Group>
      <Group title="Privacy">
        <div className="flex gap-3 px-4 py-3.5">
          <Icon icon={ShieldCheck} size={20} className="mt-0.5 text-ok" />
          <p className="text-sub text-ink-2">Folio keeps every note in your browser’s on-device database. There are no accounts, no servers and no analytics — nothing is uploaded, ever. Notes work fully offline. Locked notes are hidden behind your passcode in this app; for protection against someone with access to the device itself, use device encryption too.</p>
        </div>
      </Group>
    </>
  );
}

function Reminders() {
  const s = useData((x) => x.settings);
  const set = useData((x) => x.setSettings);
  const notes = useData((x) => x.notes);
  const ui = useUI();
  const [perm, setPerm] = useState<string>("Notification" in window ? Notification.permission : "unsupported");
  const upcoming = notes.filter((n) => n.reminderAt && !n.trashedAt).sort((a, b) => a.reminderAt! - b.reminderAt!).slice(0, 20);
  return (
    <>
      <Group title="Notifications" footer={perm === "denied" ? "Notifications are blocked. Enable them in your browser’s site settings." : "Reminders fire while Folio is open or installed on your device."}>
        <Row label="Reminders" right={<Toggle label="Reminders" checked={s.remindersEnabled} onChange={(v) => set({ remindersEnabled: v })} />} />
        <Row label="System notifications" value={perm === "granted" ? "Allowed" : perm === "denied" ? "Blocked" : perm === "unsupported" ? "Unavailable" : "Not asked"} onClick={perm === "default" ? async () => setPerm(await Notification.requestPermission()) : undefined} chevron={perm === "default"} />
        <Row label="Default time">
          <span className="min-w-0 flex-1 text-left text-body text-ink">Default time</span>
          <input type="time" aria-label="Default reminder time" value={s.defaultReminderTime} onChange={(e) => set({ defaultReminderTime: e.target.value || "09:00" })} className="rounded-r1 bg-transparent text-body text-ink-2 tnum outline-none" />
        </Row>
      </Group>
      <Group title="Upcoming">
        {upcoming.length === 0 ? <Row label={<span className="text-ink-3">No reminders</span>} /> : upcoming.map((n) => (
          <Row key={n.id} icon={Bell} iconColor="amber" label={displayTitle(n)} sub={fullDate(n.reminderAt!)} chevron onClick={() => ui.openNote(n.id)} />
        ))}
      </Group>
      <p className="px-4 text-foot text-ink-3">Checklist items can carry due dates — add one from the Insert panel while the cursor is in a task.</p>
    </>
  );
}

function DataPage() {
  const notes = useData((x) => x.notes);
  const s = useData((x) => x.settings);
  const set = useData((x) => x.setSettings);
  const d = useData();
  const ui = useUI();
  const [store, setStore] = useState({ usage: 0, quota: 0 });
  const [busy, setBusy] = useState(false);
  useEffect(() => { estimateStorage().then(setStore); }, [notes.length]);
  const samples = notes.filter((n) => n.sample).length;
  const DAYS: [number, string][] = [[7, "7 days"], [14, "14 days"], [30, "30 days"], [60, "60 days"], [90, "90 days"], [0, "Never"]];

  const pick = (accept: string, multiple: boolean, cb: (f: File[]) => void) => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = accept; i.multiple = multiple;
    i.onchange = () => cb([...(i.files ?? [])]);
    i.click();
  };
  const backup = async () => {
    download(await d.exportBackup(), `folio-backup-${new Date().toISOString().slice(0, 10)}.json`, "application/json");
    set({ lastBackup: Date.now() });
    ui.toast("Backup saved");
  };
  return (
    <>
      <Group title="Storage">
        <Row icon={HardDrive} iconColor="slate" label="Notes" value={notes.filter((n) => !n.trashedAt).length.toLocaleString()} />
        <Row label="Used on this device" value={store.usage ? formatBytes(store.usage) : "—"} />
        <Row className="relative">
          <button className="absolute inset-0" aria-label="Trash retention" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); ui.openMenu(r.right - 16, r.bottom - 8, DAYS.map(([v, l]) => ({ label: l, checked: s.trashDays === v, onSelect: () => set({ trashDays: v }) })), "right"); }} />
          <span className="min-w-0 flex-1 text-left text-body text-ink">Empty Trash after</span>
          <span className="text-sub text-ink-2">{DAYS.find((x) => x[0] === s.trashDays)?.[1]}</span>
          <Icon icon={ChevronDown} size={16} className="text-ink-3" />
        </Row>
      </Group>
      <Group title="Backup" footer={s.lastBackup ? `Last backup ${fullDate(s.lastBackup)}` : "Backups are a single file you keep. Restoring replaces notes on this device."}>
        <Row icon={Download} iconColor="blue" label="Back up everything" onClick={backup} />
        <Row icon={Upload} iconColor="green" label="Restore from backup…" onClick={() => pick(".json,application/json", false, async ([f]) => {
          if (!f) return;
          if (!(await ui.confirm({ title: "Restore backup?", message: "This replaces the notes on this device with the backup.", confirmLabel: "Restore", destructive: true }))) return;
          ui.toast((await d.restoreBackup(await readFile(f))) ? "Backup restored" : "That file isn’t a Folio backup");
        })} />
      </Group>
      <Group title="Import & export">
        <Row icon={Upload} iconColor="teal" label="Import Markdown or text…" onClick={() => pick(".md,.markdown,.txt,text/plain,text/markdown", true, async (f) => { const n = await d.importFiles(f); if (n) ui.toast(`Imported ${n} ${n === 1 ? "note" : "notes"}`); })} />
        <Row icon={Download} iconColor="orange" label="Export all as Markdown" onClick={() => {
          const live = notes.filter((n) => !n.trashedAt);
          download(live.map((n) => `# ${displayTitle(n)}\n\n${htmlToMarkdown(n.html)}`).join("\n\n---\n\n"), "folio-notes.md", "text/markdown");
        }} />
      </Group>
      <Group title="Performance" footer="Adds 10,000 notes to try virtualized lists and instant search. Easy to remove.">
        <Row icon={Zap} iconColor="amber" label="Add 10,000 sample notes" disabled={busy} onClick={async () => { setBusy(true); await d.addSamples(10000); setBusy(false); ui.toast("Added 10,000 notes"); }} />
        {samples > 0 && <Row icon={Trash2} iconColor="slate" label={`Remove ${samples.toLocaleString()} sample notes`} onClick={() => { d.removeSamples(); ui.toast("Sample notes removed"); }} />}
      </Group>
      <Group>
        <Row destructive label="Erase all data…" onClick={async () => { if (await ui.confirm({ title: "Erase everything?", message: "All notes, folders and settings on this device will be deleted. Consider a backup first.", confirmLabel: "Erase Everything", destructive: true })) { await d.eraseEverything(); ui.toast("All data erased"); } }} />
      </Group>
    </>
  );
}

function Help() {
  const [open, setOpen] = useState<number | null>(0);
  const items: [string, string][] = [
    ["Start a note", "Tap the + button. Press and hold it for a checklist, a template, or Quick Capture. Everything saves as you type."],
    ["Format with / and Markdown", "Type / on a new line to insert headings, lists, tables, images, files and sketches. Markdown shortcuts work too: # for headings, - for lists, [ ] for checklists."],
    ["Link notes together", "Type [[Note title]] to link another note. Linked notes list their backlinks in Details."],
    ["Organize", "Use folders for where a note lives and tags for what it’s about. Swipe a note for quick actions, or touch and hold for more."],
    ["Lock a note", "Set a passcode in Settings › Security, then choose Lock Note from a note’s ⋯ menu."],
    ["Install and go offline", "Add Folio to your home screen from your browser’s share or install menu. It works fully offline."],
  ];
  return (
    <Group>
      {items.map(([q, a], i) => (
        <div key={q}>
          <Row label={q} onClick={() => setOpen(open === i ? null : i)} right={<Icon icon={ChevronDown} size={16} className={cn("text-ink-3 transition-transform", open === i && "rotate-180")} />} />
          {open === i && <p className="px-4 pb-3.5 text-sub text-ink-2">{a}</p>}
        </div>
      ))}
    </Group>
  );
}

function About() {
  const s = useData((x) => x.settings);
  const mode = resolveMode(s.appearance);
  const a = auditTheme(s.themeId, mode, s.accentId);
  const min = Math.min(...Object.values(a));
  return (
    <>
      <Glass depth={2} lens className="mb-6 flex flex-col items-center rounded-r5 px-6 py-8 text-center">
        <span className="glass glass-tinted glass-2 mb-3 grid size-16 place-items-center rounded-r4 text-largetitle font-bold">F</span>
        <h2 className="text-title font-semibold text-ink">Folio</h2>
        <p className="text-sub text-ink-2 tnum">Version 1.0</p>
        <p className="mt-3 max-w-[260px] text-sub text-ink-2">Quiet, local-first notes. No accounts, no tracking, no cloud.</p>
      </Glass>
      <Group title="Theme diagnostics" footer={`${THEMES.find((t) => t.id === s.themeId)?.name} · ${mode} · ${ACCENTS.find((x) => x.id === s.accentId)?.name}. WCAG AA requires 4.5:1.`}>
        <Row label="Text on glass" value={`${a.ink.toFixed(1)}:1`} />
        <Row label="Secondary text" value={`${a.ink2.toFixed(1)}:1`} />
        <Row label="Accent on surface" value={`${a.accentOnSurface.toFixed(1)}:1`} />
        <Row label="Lowest ratio" value={<span className={min >= 4.5 ? "text-ok" : "text-danger"}>{min.toFixed(1)}:1 {min >= 4.5 ? "· AA" : ""}</span>} />
      </Group>
    </>
  );
}
