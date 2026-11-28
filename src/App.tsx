import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { useData } from "@/store/data";
import { useUI } from "@/store/ui";
import { applyAppearance } from "@/design/theme";
import { configureHaptics } from "@/lib/haptics";
import { useKeyboardVar } from "@/lib/hooks";
import { createAndOpen } from "@/lib/actions";
import { displayTitle } from "@/lib/text";
import { Ambient, useGlassRuntime } from "@/components/ui/Ambient";
import { LensDefs } from "@/components/ui/Lens";
import { ConfirmHost, MenuHost, ToastHost } from "@/components/ui/Overlays";
import { Shell } from "@/components/chrome/Shell";
import { SheetsHost } from "@/components/sheets/Sheets";
import { LockHosts } from "@/components/security/LockScreen";
import { Onboarding } from "@/components/screens/Onboarding";

function useAppearance() {
  const s = useData((x) => x.settings);
  useEffect(() => {
    applyAppearance(s);
    configureHaptics(s.haptics, s.reduceMotion);
    const root = document.documentElement;
    if (!root.classList.contains("theme-ready")) requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("theme-ready")));
  }, [s]);
  useEffect(() => {
    if (s.appearance !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyAppearance(useData.getState().settings);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [s.appearance]);
}

function useShortcuts() {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const ui = useUI.getState();
      const mod = e.metaKey || e.ctrlKey;
      const typing = (e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable=true]");
      if (mod && e.key.toLowerCase() === "n") { e.preventDefault(); e.shiftKey ? ui.set({ captureOpen: true }) : createAndOpen(); }
      else if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); ui.layout === "phone" ? ui.setTab("search") : ui.set({ searchOpen: true }); }
      else if (mod && e.key === ",") { e.preventDefault(); ui.layout === "phone" ? ui.setTab("settings") : ui.set({ settingsOpen: true }); }
      else if (mod && e.key === "\\") { e.preventDefault(); ui.layout === "desktop" ? ui.set({ sidebarHidden: !ui.sidebarHidden }) : ui.set({ sidebarOpen: !ui.sidebarOpen }); }
      else if (e.key === "?" && !typing && !mod) { ui.set({ shortcutsOpen: true }); }
      else if (e.key === "Escape" && ui.selecting) ui.endSelect();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
}

function useReminders() {
  useEffect(() => {
    const tick = () => {
      const { notes, settings, patchNote } = useData.getState();
      if (!settings.remindersEnabled) return;
      const now = Date.now();
      for (const n of notes) {
        if (n.reminderAt && n.reminderAt <= now && !n.trashedAt) {
          patchNote(n.id, { reminderAt: null }, false);
          const title = displayTitle(n);
          useUI.getState().toast(`Reminder · ${title}`, { label: "Open", fn: () => useUI.getState().openNote(n.id) });
          try {
            if ("Notification" in window && Notification.permission === "granted") {
              const opts = { body: n.locked ? "Locked note" : n.text.slice(0, 100), tag: n.id };
              navigator.serviceWorker?.ready.then((r) => r.showNotification(title, opts)).catch(() => new Notification(title, opts));
            }
          } catch { /* ignore */ }
        }
      }
    };
    const id = setInterval(tick, 15000);
    tick();
    return () => clearInterval(id);
  }, []);
}

function useAppLock(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const s = useData.getState().settings;
    if (s.passcodeHash && s.lockOnLaunch) useUI.setState({ appLocked: true });
    let hiddenAt = 0;
    const vis = () => {
      const st = useData.getState().settings;
      if (!st.passcodeHash) return;
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && (st.autoLockSec === 0 || Date.now() - hiddenAt >= st.autoLockSec * 1000)) useUI.setState({ appLocked: true, unlocked: [] });
    };
    document.addEventListener("visibilitychange", vis);
    return () => document.removeEventListener("visibilitychange", vis);
  }, [ready]);
}

function useOnlineToasts() {
  useEffect(() => {
    const off = () => useUI.getState().toast("Offline — everything still works");
    window.addEventListener("offline", off);
    if ("serviceWorker" in navigator && import.meta.env.PROD) navigator.serviceWorker.register("./sw.js").catch(() => {});
    return () => window.removeEventListener("offline", off);
  }, []);
}

export default function App() {
  const ready = useData((s) => s.ready);
  const reduceMotion = useData((s) => s.settings.reduceMotion);
  useEffect(() => { useData.getState().init(); }, []);
  useAppearance();
  useGlassRuntime();
  useKeyboardVar();
  useShortcuts();
  useReminders();
  useAppLock(ready);
  useOnlineToasts();

  return (
    <MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
      <LensDefs />
      <Ambient />
      {ready && (
        <div className="absolute inset-0 z-[1]">
          <Shell />
        </div>
      )}
      <SheetsHost />
      <MenuHost />
      <ConfirmHost />
      <ToastHost />
      <LockHosts />
      <Onboarding />
    </MotionConfig>
  );
}
