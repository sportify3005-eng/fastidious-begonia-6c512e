import { THEMES, ACCENTS, auditTheme } from "../src/design/theme";
let fails = 0, n = 0, min = 99;
for (const t of THEMES) for (const m of ["light", "dark"] as const) for (const a of ACCENTS) {
  const c = auditTheme(t.id, m, a.id);
  n++;
  for (const [k, v] of Object.entries(c)) {
    min = Math.min(min, v);
    const need = k === "ink3" || k === "ink2" || k === "ink" || k.startsWith("accent") ? 4.5 : 4.5;
    if (v < need) { fails++; console.log("FAIL", t.id, m, a.id, k, v.toFixed(2)); }
  }
}
console.log(`${n} combos, ${fails} failures, min ratio ${min.toFixed(2)}`);
