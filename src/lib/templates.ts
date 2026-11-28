import type { Template } from "@/types";

const task = (items: [string, boolean?][]) =>
  `<ul data-type="taskList">${items.map(([t, c]) => `<li data-type="taskItem" data-checked="${c ? "true" : "false"}"><p>${t}</p></li>`).join("")}</ul>`;
const ul = (items: string[]) => `<ul>${items.map((t) => `<li><p>${t}</p></li>`).join("")}</ul>`;

export const BUILTIN_TEMPLATES: Template[] = [
  {
    id: "tpl-blank", name: "Blank", description: "A clean page", icon: "file", builtin: true, html: "<p></p>",
  },
  {
    id: "tpl-meeting", name: "Meeting", description: "Agenda, notes, actions", icon: "users", builtin: true,
    html: `<h2>Agenda</h2>${ul(["", ""])}<h2>Notes</h2><p></p><h2>Actions</h2>${task([["", false]])}`,
  },
  {
    id: "tpl-journal", name: "Daily journal", description: "Reflect on the day", icon: "book", builtin: true,
    html: `<h2>{{date}}</h2><h3>Highlights</h3><p></p><h3>Grateful for</h3>${ul(["", "", ""])}<h3>Tomorrow</h3>${task([["", false]])}`,
  },
  {
    id: "tpl-todo", name: "To-do", description: "A simple checklist", icon: "check", builtin: true,
    html: task([["", false], ["", false], ["", false]]),
  },
  {
    id: "tpl-week", name: "Weekly plan", description: "Priorities by day", icon: "calendar", builtin: true,
    html: `<h3>Focus</h3><p></p>${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map((d) => `<h3>${d}</h3>${task([["", false]])}`).join("")}`,
  },
  {
    id: "tpl-project", name: "Project brief", description: "Goal, scope, milestones", icon: "briefcase", builtin: true,
    html: `<h2>Goal</h2><p></p><h2>Scope</h2>${ul(["", ""])}<h2>Milestones</h2><table><tbody><tr><th><p>Milestone</p></th><th><p>Owner</p></th><th><p>Due</p></th></tr><tr><td><p></p></td><td><p></p></td><td><p></p></td></tr></tbody></table><h2>Risks</h2><p></p>`,
  },
  {
    id: "tpl-reading", name: "Reading notes", description: "Quotes and takeaways", icon: "bookmark", builtin: true,
    html: `<h2>Title &amp; author</h2><p></p><h3>Key ideas</h3>${ul(["", ""])}<h3>Quotes</h3><blockquote><p></p></blockquote><h3>Takeaway</h3><p></p>`,
  },
  {
    id: "tpl-packing", name: "Packing list", description: "Before you travel", icon: "plane", builtin: true,
    html: `<h3>Essentials</h3>${task([["Passport", false], ["Charger", false], ["Wallet", false]])}<h3>Clothes</h3>${task([["", false]])}<h3>Toiletries</h3>${task([["", false]])}`,
  },
  {
    id: "tpl-recipe", name: "Recipe", description: "Ingredients and steps", icon: "coffee", builtin: true,
    html: `<h3>Ingredients</h3>${ul(["", ""])}<h3>Method</h3><ol><li><p></p></li><li><p></p></li></ol><h3>Notes</h3><p></p>`,
  },
];

export const fillTemplate = (html: string) =>
  html.replace(/\{\{date\}\}/g, new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }));
