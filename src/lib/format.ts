const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const dateFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const dateYearFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const fullFmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function relativeDate(ts: number, now = Date.now()) {
  const d = new Date(ts);
  const diff = startOfDay(new Date(now)) - startOfDay(d);
  const day = 86400000;
  if (diff <= 0) return timeFmt.format(d);
  if (diff === day) return "Yesterday";
  if (diff < 7 * day) return dayFmt.format(d);
  return d.getFullYear() === new Date(now).getFullYear() ? dateFmt.format(d) : dateYearFmt.format(d);
}
export const fullDate = (ts: number) => fullFmt.format(new Date(ts));
export const shortDate = (ts: number) => dateFmt.format(new Date(ts));
export const toLocalInput = (ts: number) => {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const dayKey = (ts: number) => startOfDay(new Date(ts));
export const daysLeft = (trashedAt: number, days: number) => Math.max(0, Math.ceil((trashedAt + days * 86400000 - Date.now()) / 86400000));
