import type { Note } from "@/types";
import { escapeHtml, displayTitle } from "./text";
import { htmlToMarkdown, htmlToPlain } from "./markdown";

export function download(data: Blob | string, filename: string, type = "text/plain") {
  const blob = typeof data === "string" ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const safeName = (n: Note) => displayTitle(n).replace(/[\\/:*?"<>|]/g, "-").slice(0, 60) || "Note";

const CSS = `body{font:16px/1.6 -apple-system,"SF Pro Text",Inter,system-ui,sans-serif;color:#1a1a1c;max-width:680px;margin:40px auto;padding:0 20px}h1{font-size:28px;letter-spacing:-.02em}h2{font-size:21px}h3{font-size:18px}img{max-width:100%;border-radius:12px}blockquote{border-left:3px solid #bbb;margin-left:0;padding-left:14px;color:#555}pre,code{background:#f1f1f3;border-radius:6px}code{padding:2px 5px}pre{padding:12px;overflow:auto}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:6px 10px;text-align:left}mark{background:#fbeaa8}ul[data-type=taskList]{list-style:none;padding-left:0}ul[data-type=taskList] li{display:flex;gap:8px}ul[data-type=taskList] label{display:none}li[data-checked=true]::before{content:"☑"}li[data-checked=false]::before{content:"☐"}li[data-checked=true]>div{text-decoration:line-through;color:#888}hr{border:0;border-top:1px solid #ddd}`;
export const noteToHtmlDoc = (n: Note) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(displayTitle(n))}</title><style>${CSS}</style></head><body><h1>${escapeHtml(displayTitle(n))}</h1>${n.html}</body></html>`;

export type ExportFormat = "pdf" | "md" | "txt" | "html";
export function exportNote(n: Note, fmt: ExportFormat) {
  const name = safeName(n);
  if (fmt === "md") download(`# ${displayTitle(n)}\n\n${htmlToMarkdown(n.html)}`, `${name}.md`, "text/markdown");
  else if (fmt === "txt") download(`${displayTitle(n)}\n\n${htmlToPlain(n.html)}`, `${name}.txt`);
  else if (fmt === "html") download(noteToHtmlDoc(n), `${name}.html`, "text/html");
  else printPdf(n);
}

export function printPdf(n: Note) {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(f);
  const d = f.contentDocument!;
  d.open();
  d.write(noteToHtmlDoc(n));
  d.close();
  setTimeout(() => {
    f.contentWindow?.focus();
    f.contentWindow?.print();
    setTimeout(() => f.remove(), 2000);
  }, 250);
}

export async function shareNote(n: Note): Promise<"shared" | "unsupported"> {
  const text = `${displayTitle(n)}\n\n${htmlToPlain(n.html)}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: displayTitle(n), text });
      return "shared";
    } catch {
      return "shared";
    }
  }
  return "unsupported";
}
export const noteAsText = (n: Note) => `${displayTitle(n)}\n\n${htmlToPlain(n.html)}`;
export const noteAsMarkdown = (n: Note) => `# ${displayTitle(n)}\n\n${htmlToMarkdown(n.html)}`;
export async function copyText(s: string) {
  try {
    await navigator.clipboard.writeText(s);
    return true;
  } catch {
    return false;
  }
}

export const readFile = (f: File) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsText(f);
  });
export const readDataUrl = (f: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(f);
  });

/** Downscale to keep IndexedDB lean. */
export async function imageToDataUrl(file: File, max = 1600, quality = 0.86): Promise<string> {
  const url = await readDataUrl(file);
  if (file.type === "image/gif" || file.type === "image/svg+xml") return url;
  const img = new Image();
  await new Promise((res, rej) => {
    img.onload = res;
    img.onerror = rej;
    img.src = url;
  });
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}
