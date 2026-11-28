import type { Note } from "@/types";

const ENT: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
export const decodeEntities = (s: string) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENT[m] ?? m);
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(img|div data-attachment)[^>]*>/g, " ")
      .replace(/<\/(p|h[1-6]|li|tr|blockquote|pre|div)>/g, "\n")
      .replace(/<br\s*\/?>/g, "\n")
      .replace(/<\/(td|th)>/g, "  ")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const countWords = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);
export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 220));

export function checklistProgress(html: string) {
  const done = (html.match(/data-checked="true"/g) || []).length;
  const open = (html.match(/data-checked="false"/g) || []).length;
  return { done, total: done + open };
}
export const hasImage = (html: string) => html.includes("<img");
export const hasChecklist = (html: string) => html.includes('data-type="taskList"');

export const displayTitle = (n: Pick<Note, "title" | "text">) => {
  if (n.title.trim()) return n.title.trim();
  const first = n.text.split("\n").find((l) => l.trim());
  return first ? first.trim().slice(0, 80) : "Untitled";
};
export const snippet = (n: Pick<Note, "title" | "text">, max = 140) => {
  let body = n.text;
  if (!n.title.trim()) {
    const idx = body.split("\n").findIndex((l) => l.trim());
    body = body.split("\n").slice(idx + 1).join(" ");
  }
  return body.replace(/\s+/g, " ").trim().slice(0, max);
};

export function wikiTargets(html: string): string[] {
  const out: string[] = [];
  const re = /data-wiki="([^"]*)"/g;
  let m;
  while ((m = re.exec(html))) out.push(decodeEntities(m[1]).toLowerCase());
  return out;
}

const lcCache = new WeakMap<Note, string>();
export const searchBlob = (n: Note) => {
  let v = lcCache.get(n);
  if (!v) {
    v = (n.title + "\n" + n.text).toLowerCase();
    lcCache.set(n, v);
  }
  return v;
};

/** Split text into [plain, hit, plain, hit…] parts for highlighting. */
export function splitHits(text: string, terms: string[]): { t: string; hit: boolean }[] {
  const ts = terms.filter(Boolean).map(escapeRegExp);
  if (!ts.length) return [{ t: text, hit: false }];
  const re = new RegExp(`(${ts.join("|")})`, "gi");
  return text.split(re).filter((s) => s !== "").map((t, i) => ({ t, hit: i % 2 === 1 }));
}

/** Centered excerpt around the first hit. */
export function excerpt(text: string, terms: string[], len = 140) {
  const flat = text.replace(/\s+/g, " ");
  const low = flat.toLowerCase();
  let at = -1;
  for (const t of terms) {
    const i = t ? low.indexOf(t) : -1;
    if (i >= 0 && (at < 0 || i < at)) at = i;
  }
  if (at < 0) return flat.slice(0, len);
  const start = Math.max(0, at - 40);
  return (start > 0 ? "…" : "") + flat.slice(start, start + len);
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

export const formatBytes = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : b < 1073741824 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1073741824).toFixed(2)} GB`);
