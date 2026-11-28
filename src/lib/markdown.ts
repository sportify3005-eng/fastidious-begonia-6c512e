import { marked } from "marked";
import { escapeHtml } from "./text";

/** HTML (TipTap) → Markdown. Small, dependency-free DOM walk. */
export function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const out = blocks(doc.body, 0).trim();
  return out.replace(/\n{3,}/g, "\n\n") + "\n";
}

function inline(node: Node): string {
  let s = "";
  node.childNodes.forEach((c) => {
    if (c.nodeType === 3) {
      s += (c.textContent || "").replace(/([*_`\\])/g, "\\$1");
      return;
    }
    if (c.nodeType !== 1) return;
    const el = c as HTMLElement;
    const t = el.tagName.toLowerCase();
    const inner = () => inline(el);
    if (t === "strong" || t === "b") s += `**${inner()}**`;
    else if (t === "em" || t === "i") s += `*${inner()}*`;
    else if (t === "s" || t === "del") s += `~~${inner()}~~`;
    else if (t === "u") s += `<u>${inner()}</u>`;
    else if (t === "mark") s += `==${inner()}==`;
    else if (t === "code") s += "`" + el.textContent + "`";
    else if (t === "br") s += "  \n";
    else if (t === "img") s += `![${el.getAttribute("alt") || ""}](${el.getAttribute("src") || ""})`;
    else if (t === "a") {
      const w = el.getAttribute("data-wiki");
      s += w ? `[[${w}]]` : `[${inner()}](${el.getAttribute("href") || ""})`;
    } else s += inner();
  });
  return s;
}

function blocks(node: Node, depth: number): string {
  let s = "";
  node.childNodes.forEach((c) => {
    if (c.nodeType === 3) {
      if ((c.textContent || "").trim()) s += c.textContent + "\n\n";
      return;
    }
    if (c.nodeType !== 1) return;
    const el = c as HTMLElement;
    const t = el.tagName.toLowerCase();
    const pad = "  ".repeat(depth);
    if (/^h[1-6]$/.test(t)) s += `${"#".repeat(Number(t[1]))} ${inline(el)}\n\n`;
    else if (t === "p") s += `${inline(el)}\n\n`;
    else if (t === "blockquote") s += blocks(el, 0).trim().split("\n").map((l) => `> ${l}`).join("\n") + "\n\n";
    else if (t === "hr") s += "---\n\n";
    else if (t === "pre") s += "```\n" + (el.textContent || "") + "\n```\n\n";
    else if (t === "ul" || t === "ol") s += list(el, depth) + (depth === 0 ? "\n" : "");
    else if (t === "table") s += table(el) + "\n\n";
    else if (t === "img") s += `${inline(el.parentElement!.cloneNode(false) as Node) || ""}![](${el.getAttribute("src")})\n\n`;
    else if (el.hasAttribute("data-attachment")) s += `[📎 ${el.getAttribute("data-name")}]()\n\n`;
    else s += blocks(el, depth) || inline(el);
    void pad;
  });
  return s;
}

function list(el: HTMLElement, depth: number): string {
  const ordered = el.tagName.toLowerCase() === "ol";
  const task = el.getAttribute("data-type") === "taskList";
  let i = 1;
  let s = "";
  Array.from(el.children).forEach((li) => {
    const pad = "  ".repeat(depth);
    const marker = task ? `- [${li.getAttribute("data-checked") === "true" ? "x" : " "}]` : ordered ? `${i++}.` : "-";
    const own: string[] = [];
    let nested = "";
    li.childNodes.forEach((n) => {
      if (n.nodeType !== 1) return;
      const e = n as HTMLElement;
      const tn = e.tagName.toLowerCase();
      if (tn === "ul" || tn === "ol") nested += list(e, depth + 1);
      else if (tn === "label") return;
      else if (tn === "div" || tn === "p") {
        e.childNodes.forEach((cn) => {
          if (cn.nodeType === 1 && /^(ul|ol)$/i.test((cn as HTMLElement).tagName)) nested += list(cn as HTMLElement, depth + 1);
          else if (cn.nodeType === 1 && (cn as HTMLElement).tagName.toLowerCase() === "p") own.push(inline(cn));
          else own.push(inline({ childNodes: [cn] } as unknown as Node));
        });
      } else own.push(inline(e));
    });
    s += `${pad}${marker} ${own.join(" ").trim()}\n${nested}`;
  });
  return s;
}

function table(el: HTMLElement): string {
  const rows = Array.from(el.querySelectorAll("tr")).map((r) => Array.from(r.children).map((c) => inline(c).replace(/\|/g, "\\|").replace(/\n/g, " ")));
  if (!rows.length) return "";
  const w = Math.max(...rows.map((r) => r.length));
  const norm = rows.map((r) => [...r, ...Array(w - r.length).fill("")]);
  const line = (r: string[]) => `| ${r.join(" | ")} |`;
  return [line(norm[0]), line(Array(w).fill("---")), ...norm.slice(1).map(line)].join("\n");
}

export function htmlToPlain(html: string) {
  return htmlToMarkdown(html)
    .replace(/[*_~`#>]/g, "")
    .replace(/\[\[(.+?)\]\]/g, "$1");
}

/** Markdown → TipTap-compatible HTML. */
export function markdownToHtml(md: string): string {
  const withMarks = md.replace(/==([^=\n]+)==/g, "<mark>$1</mark>").replace(/\[\[([^\]\n]+)\]\]/g, (_m, t) => `<a data-wiki="${escapeHtml(t)}" href="#">${escapeHtml(t)}</a>`);
  const raw = marked.parse(withMarks, { gfm: true, breaks: false, async: false }) as string;
  const doc = new DOMParser().parseFromString(raw, "text/html");
  doc.querySelectorAll("ul").forEach((ul) => {
    const lis = Array.from(ul.children);
    if (lis.length && lis.every((li) => li.querySelector(":scope > input[type=checkbox], :scope > p > input[type=checkbox]"))) {
      ul.setAttribute("data-type", "taskList");
      lis.forEach((li) => {
        const cb = li.querySelector("input[type=checkbox]") as HTMLInputElement;
        li.setAttribute("data-type", "taskItem");
        li.setAttribute("data-checked", cb.checked || cb.hasAttribute("checked") ? "true" : "false");
        cb.remove();
      });
    }
  });
  return doc.body.innerHTML;
}

export function textToHtml(txt: string) {
  return txt
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}
