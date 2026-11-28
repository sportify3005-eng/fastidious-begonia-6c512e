import type { Folder, Note, Tag } from "@/types";
import { htmlToText, uid } from "./text";

const now = () => Date.now();
const mk = (p: Partial<Note> & { html: string; title: string }): Note => ({
  id: uid(), text: htmlToText(p.html), createdAt: now(), updatedAt: now(), folderId: null, tags: [], pinned: false, favorite: false,
  archived: false, trashedAt: null, color: null, locked: false, reminderAt: null, ...p,
});

export function seedData() {
  const t = now();
  const personal: Folder = { id: uid(), name: "Personal", parentId: null, color: "teal", icon: "home", createdAt: t };
  const work: Folder = { id: uid(), name: "Work", parentId: null, color: "blue", icon: "briefcase", createdAt: t };
  const ideas: Folder = { id: uid(), name: "Ideas", parentId: work.id, color: "amber", icon: "lightbulb", createdAt: t };
  const tagRead: Tag = { id: uid(), name: "reading", color: "plum" };
  const tagHome: Tag = { id: uid(), name: "home", color: "green" };

  const notes: Note[] = [
    mk({
      title: "Welcome to Folio", pinned: true, color: "blue", updatedAt: t - 1000,
      html: `<p>A quiet place to think. Everything you write stays on this device and saves as you type.</p><h2>Try writing</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Open this note</p></li><li data-type="taskItem" data-checked="false"><p>Type <code>/</code> for the insert menu</p></li><li data-type="taskItem" data-checked="false"><p>Select text to style it with the floating toolbar</p></li><li data-type="taskItem" data-checked="false"><p>Link notes together with [[double brackets]]</p></li></ul><p>Markdown shortcuts work as you type: <code>#</code> for headings, <code>-</code> for lists, <code>[ ]</code> for checklists, <code>**bold**</code> and <code>==highlight==</code>.</p>`,
    }),
    mk({
      title: "Grocery run", folderId: personal.id, tags: [tagHome.id], pinned: true, updatedAt: t - 3600e3,
      html: `<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Oat milk</p></li><li data-type="taskItem" data-checked="true"><p>Sourdough</p></li><li data-type="taskItem" data-checked="false"><p>Lemons</p></li><li data-type="taskItem" data-checked="false"><p>Basil</p></li><li data-type="taskItem" data-checked="false"><p>Olive oil</p></li></ul>`,
    }),
    mk({
      title: "Q3 planning", folderId: work.id, color: "amber", updatedAt: t - 86400e3,
      html: `<h2>Priorities</h2><ol><li><p>Ship the offline-first rewrite</p></li><li><p>Reduce cold start under 800ms</p></li><li><p>Accessibility audit</p></li></ol><h2>Milestones</h2><table><tbody><tr><th><p>Milestone</p></th><th><p>Owner</p></th><th><p>Due</p></th></tr><tr><td><p>Design freeze</p></td><td><p>Mia</p></td><td><p>Aug 12</p></td></tr><tr><td><p>Beta</p></td><td><p>Jon</p></td><td><p>Sep 02</p></td></tr></tbody></table>`,
    }),
    mk({
      title: "Reading list", folderId: personal.id, tags: [tagRead.id], favorite: true, updatedAt: t - 2 * 86400e3,
      html: `<blockquote><p>The details are not the details. They make the design.</p></blockquote><ul><li><p>The Design of Everyday Things</p></li><li><p>A Pattern Language</p></li><li><p>Shape Up</p></li></ul>`,
    }),
    mk({
      title: "Product ideas", folderId: ideas.id, color: "plum", updatedAt: t - 3 * 86400e3,
      html: `<h2>Someday</h2><p>A shared shopping list that works on a train with no signal. Sync when the network returns, merge without conflict.</p><p>See also [[Q3 planning]].</p>`,
    }),
    mk({
      title: "Weekend trip", folderId: personal.id, updatedAt: t - 5 * 86400e3,
      html: `<h3>Packing</h3><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Passport</p></li><li data-type="taskItem" data-checked="false"><p>Charger</p></li><li data-type="taskItem" data-checked="false"><p>Camera</p></li></ul>`,
    }),
  ];
  return { folders: [personal, work, ideas], tags: [tagRead, tagHome], notes };
}

const WORDS = "light glass note calm focus draft idea plan review sketch design margin quiet window paper thread surface layer depth signal system spring motion garden river stone morning evening coffee travel budget reading habit recipe project meeting outline summary archive memory chapter notebook".split(" ");
const FOLDS = [null];
export function generateSamples(count: number, folderIds: string[]): Note[] {
  const out: Note[] = [];
  const t = now();
  const rnd = (n: number) => Math.floor(Math.random() * n);
  for (let i = 0; i < count; i++) {
    const w = () => WORDS[rnd(WORDS.length)];
    const title = `${w()[0].toUpperCase()}${w().slice(1)} ${w()} ${i + 1}`;
    const body = Array.from({ length: 3 + rnd(3) }, () => Array.from({ length: 12 + rnd(14) }, w).join(" ") + ".");
    const at = t - rnd(400) * 86400e3 - rnd(86400e3);
    out.push({
      id: uid(), title, html: body.map((p) => `<p>${p}</p>`).join(""), text: body.join("\n"), createdAt: at, updatedAt: at,
      folderId: folderIds.length && rnd(3) === 0 ? folderIds[rnd(folderIds.length)] : FOLDS[0], tags: [], pinned: false, favorite: rnd(40) === 0,
      archived: false, trashedAt: null, color: null, locked: false, reminderAt: null, sample: true,
    });
  }
  return out;
}
