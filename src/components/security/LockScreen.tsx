import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { Delete, Fingerprint, Lock } from "lucide-react";
import { useData } from "@/store/data";
import { useUI } from "@/store/ui";
import { cn } from "@/utils/cn";
import { SPRING } from "@/design/tokens";
import { haptic } from "@/lib/haptics";
import { hashPasscode, randomSalt, verifyBiometric } from "@/lib/security";
import { Sheet } from "@/components/ui/Sheet";
import { Glass } from "@/components/ui/Glass";
import { Icon } from "@/components/ui/Icon";

const LEN = 4;

/** Passcode keypad — glass keys, shake on error. onComplete returns true when accepted. */
export function Keypad({ title, subtitle, onComplete, onBiometric }: { title: string; subtitle?: string; onComplete: (code: string) => Promise<boolean>; onBiometric?: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);
  const controls = useAnimationControls();
  const busy = useRef(false);

  const press = async (d: string) => {
    if (busy.current) return;
    haptic("light");
    const next = (code + d).slice(0, LEN);
    setCode(next);
    setError(false);
    if (next.length === LEN) {
      busy.current = true;
      const ok = await onComplete(next);
      busy.current = false;
      if (!ok) {
        haptic("warning");
        setError(true);
        controls.start({ x: [0, -10, 10, -7, 7, -3, 0], transition: { duration: 0.4 } });
        setTimeout(() => { setCode(""); }, 380);
      }
    }
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") setCode((c) => c.slice(0, -1));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
  return (
    <div className="flex flex-col items-center pb-4 pt-2">
      <Glass depth={2} className="mb-4 grid size-12 place-items-center rounded-full text-ink-2"><Icon icon={Lock} size={20} /></Glass>
      <h2 className="text-title font-semibold text-ink">{title}</h2>
      <p className={cn("mt-1 h-5 text-sub", error ? "text-danger" : "text-ink-2")} role="status">{error ? "Incorrect passcode" : subtitle}</p>
      <motion.div animate={controls} className="my-5 flex gap-4" aria-label={`${code.length} of ${LEN} digits entered`}>
        {Array.from({ length: LEN }).map((_, i) => (
          <motion.span key={i} animate={{ scale: i < code.length ? 1.1 : 1 }} transition={SPRING.press} className={cn("size-3 rounded-full transition-colors duration-150", i < code.length ? (error ? "bg-danger" : "bg-ink") : "shadow-[inset_0_0_0_1.5px_var(--ink-3)]")} />
        ))}
      </motion.div>
      <div className="grid grid-cols-3 gap-x-4 gap-y-3">
        {keys.map((k) => <Key key={k} label={k} onClick={() => press(k)} />)}
        <span className="grid size-[68px] place-items-center">
          {onBiometric && (
            <button aria-label="Use biometrics" onClick={onBiometric} className="grid size-[68px] place-items-center rounded-full text-ink-2"><Icon icon={Fingerprint} size={26} /></button>
          )}
        </span>
        <Key label="0" onClick={() => press("0")} />
        <button aria-label="Delete" onClick={() => { haptic("light"); setCode((c) => c.slice(0, -1)); }} className="grid size-[68px] place-items-center rounded-full text-ink-2 active:scale-90"><Icon icon={Delete} size={24} /></button>
      </div>
    </div>
  );
}
function Key({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <motion.button whileTap={{ scale: 0.93 }} transition={SPRING.press} onClick={onClick} aria-label={label} className="glass glass-1 glass-press grid size-[68px] place-items-center rounded-full text-[28px] font-light text-ink tnum">
      {label}
    </motion.button>
  );
}

async function check(code: string) {
  const { passcodeHash, passcodeSalt } = useData.getState().settings;
  if (!passcodeHash || !passcodeSalt) return true;
  return (await hashPasscode(code, passcodeSalt)) === passcodeHash;
}

/** Full-screen app lock. */
function AppLock() {
  const locked = useUI((s) => s.appLocked);
  const bioId = useData((s) => s.settings.biometricId);
  const bio = async () => {
    if (bioId && (await verifyBiometric(bioId))) useUI.setState({ appLocked: false });
  };
  useEffect(() => { if (locked && bioId) bio(); }, [locked]); // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <AnimatePresence>
      {locked && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }} className="page-bg fixed inset-0 z-[120] grid place-items-center" role="dialog" aria-label="Folio is locked">
          <Glass depth={3} lens className="rounded-r6 px-8 py-6">
            <Keypad title="Folio is locked" subtitle="Enter passcode" onBiometric={bioId ? bio : undefined} onComplete={async (c) => { const ok = await check(c); if (ok) { haptic("success"); useUI.setState({ appLocked: false }); } return ok; }} />
          </Glass>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/** Unlock a note (or confirm identity for a sensitive change). */
function UnlockSheet() {
  const p = useUI((s) => s.unlockPrompt);
  const set = useUI((s) => s.set);
  const bioId = useData((s) => s.settings.biometricId);
  const hasPass = useData((s) => !!s.settings.passcodeHash);
  const done = () => { if (p?.noteId) useUI.getState().unlockNote(p.noteId); const cb = p?.onDone; set({ unlockPrompt: null }); setTimeout(() => cb?.(), 200); };
  useEffect(() => { if (p && !hasPass) done(); }); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={!!p && hasPass} onClose={() => set({ unlockPrompt: null })} title="Enter Passcode" z={110}>
      <Keypad title={p?.noteId ? "Unlock Note" : "Enter Passcode"} subtitle="Enter your passcode" onBiometric={bioId ? async () => { if (await verifyBiometric(bioId)) done(); } : undefined} onComplete={async (c) => { const ok = await check(c); if (ok) { haptic("success"); done(); } return ok; }} />
    </Sheet>
  );
}

/** Create or change the passcode. */
function SetupSheet() {
  const p = useUI((s) => s.passcodeSetup);
  const set = useUI((s) => s.set);
  const setSettings = useData((s) => s.setSettings);
  const [first, setFirst] = useState<string | null>(null);
  useEffect(() => { if (p) setFirst(null); }, [p]);
  return (
    <Sheet open={!!p} onClose={() => set({ passcodeSetup: null })} title="Passcode" z={110}>
      <Keypad
        key={first ? "confirm" : "new"}
        title={first ? "Confirm Passcode" : "New Passcode"}
        subtitle={first ? "Enter it once more" : "Choose a 4-digit passcode"}
        onComplete={async (c) => {
          if (!first) { setFirst(c); return true; }
          if (c !== first) { setFirst(null); return false; }
          const salt = randomSalt();
          setSettings({ passcodeHash: await hashPasscode(c, salt), passcodeSalt: salt });
          haptic("success");
          const cb = p?.onDone;
          set({ passcodeSetup: null });
          useUI.getState().toast("Passcode set");
          cb?.();
          return true;
        }}
      />
    </Sheet>
  );
}

export function LockHosts() {
  return (
    <>
      <AppLock />
      <UnlockSheet />
      <SetupSheet />
    </>
  );
}
