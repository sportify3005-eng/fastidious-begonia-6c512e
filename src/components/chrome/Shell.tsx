import { AnimatePresence, motion, useDragControls, useMotionValue } from "framer-motion";
import { PanelLeft, PenLine } from "lucide-react";
import { useUI, type Route } from "@/store/ui";
import { useData } from "@/store/data";
import { SPRING } from "@/design/tokens";
import { createAndOpen } from "@/lib/actions";
import { TabBar } from "./TabBar";
import { Sidebar } from "./Sidebar";
import { NoteList } from "@/components/notes/NoteList";
import { FoldersScreen } from "@/components/screens/FoldersScreen";
import { SearchScreen } from "@/components/screens/SearchScreen";
import { Settings } from "@/components/settings/Settings";
import { EditorScreen } from "@/components/editor/EditorScreen";
import { EmptyState } from "@/components/ui/Controls";
import { IconButton } from "@/components/ui/Glass";
import { Sheet } from "@/components/ui/Sheet";

export function Shell() {
  const layout = useUI((s) => s.layout);
  return layout === "phone" ? <PhoneShell /> : <WideShell />;
}

const isReduced = () => document.documentElement.classList.contains("rm");
const FULL = "inset(0px 0px 0px 0px round 0px)";
const clipFor = (r: { x: number; y: number; w: number; h: number; r?: number }) =>
  `inset(${Math.max(0, r.y)}px ${Math.max(0, window.innerWidth - r.x - r.w)}px ${Math.max(0, window.innerHeight - r.y - r.h)}px ${Math.max(0, r.x)}px round ${r.r ?? 20}px)`;

/* ───────── Phone: tab root + gesture-driven stack ───────── */
function PhoneShell() {
  const tab = useUI((s) => s.tab);
  const stack = useUI((s) => s.stack);
  const exitMode = useUI((s) => s.exitMode);
  const covered = stack.length > 0;
  return (
    <div className="absolute inset-0 overflow-hidden">
      <motion.div className="absolute inset-0" animate={{ x: covered && !isReduced() ? "-16%" : 0, opacity: covered ? 0.55 : 1 }} transition={SPRING.soft}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={tab} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            {tab === "notes" && <NoteList scope={{ kind: "all" }} variant="home" />}
            {tab === "folders" && <FoldersScreen />}
            {tab === "search" && <SearchScreen />}
            {tab === "settings" && <Settings />}
          </motion.div>
        </AnimatePresence>
      </motion.div>
      <TabBar />
      <AnimatePresence custom={exitMode}>
        {stack.map((r, i) => (
          <Page key={r.key} route={r} covered={i < stack.length - 1} z={40 + i} exitMode={exitMode} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function Page({ route, covered, z, exitMode }: { route: Route; covered: boolean; z: number; exitMode: "swipe" | "origin" | "slide" }) {
  const ui = useUI();
  const x = useMotionValue(0);
  const controls = useDragControls();
  const reduce = isReduced();
  const rect = route.kind === "editor" ? route.origin : null;
  const top = !covered;
  return (
    <motion.div
      className="page-bg absolute inset-0 overflow-hidden"
      style={{ x, zIndex: z }}
      custom={exitMode}
      initial={reduce ? { opacity: 0 } : rect ? { clipPath: clipFor(rect), opacity: 0.4 } : { x: "100%" }}
      animate={reduce ? { opacity: 1 } : covered ? { x: "-16%", opacity: 0.55, clipPath: FULL } : { x: 0, opacity: 1, clipPath: FULL }}
      variants={{ out: (mode: string) => (reduce ? { opacity: 0 } : rect && mode === "origin" ? { clipPath: clipFor(rect), opacity: 0 } : { x: "100%" }) }}
      exit="out"
      transition={SPRING.soft}
      drag={top && !reduce ? "x" : false}
      dragListener={false}
      dragControls={controls}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={{ left: 0, right: 1 }}
      dragSnapToOrigin
      onDragEnd={(_, i) => { if (i.offset.x > window.innerWidth * 0.3 || i.velocity.x > 520) ui.back("swipe"); }}
    >
      {top && <div className="absolute inset-y-0 left-0 z-[60] w-4 touch-none" onPointerDown={(e) => controls.start(e)} aria-hidden />}
      {route.kind === "editor" ? (
        <EditorScreen noteId={route.noteId} back={() => ui.back(rect ? "origin" : "slide")} />
      ) : (
        <NoteList scope={route.scope} variant="page" />
      )}
    </motion.div>
  );
}

/* ───────── Tablet / desktop: sidebar · list · editor ───────── */
function WideShell() {
  const ui = useUI();
  const noteId = useUI((s) => s.noteId);
  const desktop = ui.layout === "desktop";
  const exists = useData((s) => (noteId ? !!s.byId[noteId] : false));
  return (
    <div className="absolute inset-0 flex p-2">
      <AnimatePresence initial={false}>
        {desktop && !ui.sidebarHidden && (
          <motion.aside key="sb" initial={{ width: 0, opacity: 0 }} animate={{ width: 272, opacity: 1 }} exit={{ width: 0, opacity: 0 }} transition={SPRING.soft} className="shrink-0 overflow-hidden">
            <div className="h-full pr-2"><Sidebar /></div>
          </motion.aside>
        )}
      </AnimatePresence>
      <section className="relative h-full shrink-0 overflow-hidden" style={{ width: desktop ? 348 : 320 }} aria-label="Notes">
        <NoteList scope={ui.scope} variant="pane" />
      </section>
      <main className="canvas-pane relative min-w-0 flex-1 overflow-hidden rounded-r5" aria-label="Editor">
        {noteId && exists ? (
          <EditorScreen key={noteId} noteId={noteId} />
        ) : (
          <div className="grid h-full place-items-center">
            <EmptyState icon={PenLine} title="No note selected" text="Choose a note from the list, or start a new one." action={{ label: "New Note", onClick: () => createAndOpen() }} />
          </div>
        )}
        {desktop && ui.sidebarHidden && (
          <div className="absolute left-3 top-3 z-40"><IconButton icon={PanelLeft} label="Show sidebar" variant="glass" onClick={() => ui.set({ sidebarHidden: false })} /></div>
        )}
      </main>

      {/* tablet sidebar overlay */}
      {!desktop && (
        <AnimatePresence>
          {ui.sidebarOpen && (
            <div className="fixed inset-0 z-50">
              <motion.div className="absolute inset-0 bg-black/25 dark:bg-black/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => ui.set({ sidebarOpen: false })} />
              <motion.div className="absolute bottom-2 left-2 top-2" initial={{ x: -290 }} animate={{ x: 0 }} exit={{ x: -290 }} transition={SPRING.soft}><Sidebar overlay /></motion.div>
            </div>
          )}
        </AnimatePresence>
      )}

      <Sheet open={ui.settingsOpen} onClose={() => ui.set({ settingsOpen: false })} title="Settings" size="large" width={640}>
        <div className="pt-2"><Settings embedded /></div>
      </Sheet>
      <Sheet open={ui.searchOpen} onClose={() => ui.set({ searchOpen: false })} title="Search" size="large" width={640}>
        <div className="-mx-4 h-[min(560px,70vh)]"><SearchScreen embedded onDone={() => ui.set({ searchOpen: false })} /></div>
      </Sheet>
    </div>
  );
}
