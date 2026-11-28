import { InputRule, Mark, Node, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import { TableKit } from "@tiptap/extension-table";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { formatBytes } from "@/lib/text";

/** Task item with an optional due date, rendered as a chip via data-due. */
const DueTaskItem = TaskItem.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      due: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-due"),
        renderHTML: (a: Record<string, unknown>) => (a.due ? { "data-due": a.due as string } : {}),
      },
    };
  },
});

/** [[wiki links]] — typed as [[Title]] and resolved by title. */
export const WikiLink = Mark.create({
  name: "wikiLink",
  priority: 1100,
  inclusive: false,
  addAttributes() {
    return { title: { default: "", parseHTML: (el: HTMLElement) => el.getAttribute("data-wiki"), renderHTML: (a: Record<string, unknown>) => ({ "data-wiki": a.title as string }) } };
  },
  parseHTML() {
    return [{ tag: "a[data-wiki]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["a", mergeAttributes(HTMLAttributes, { href: "#" }), 0];
  },
  addInputRules() {
    return [
      new InputRule({
        find: /\[\[([^\]\n]+)\]\]$/,
        handler: ({ state, range, match }) => {
          const title = match[1].trim();
          state.tr.replaceWith(range.from, range.to, state.schema.text(title, [this.type.create({ title })]));
        },
      }),
    ];
  },
});

/** File attachment stored inline (data URL) — works fully offline. */
export const Attachment = Node.create({
  name: "attachment",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return {
      name: { default: "File", parseHTML: (el: HTMLElement) => el.getAttribute("data-name") },
      size: { default: 0, parseHTML: (el: HTMLElement) => Number(el.getAttribute("data-size") || 0) },
      src: { default: "", parseHTML: (el: HTMLElement) => el.getAttribute("data-src") },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-attachment]" }];
  },
  renderHTML({ node }) {
    return ["div", { "data-attachment": "", "data-name": node.attrs.name, "data-size": node.attrs.size, "data-size-label": formatBytes(node.attrs.size), "data-src": node.attrs.src }, node.attrs.name];
  },
});

export const buildExtensions = (placeholder: string) => [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false, autolink: true, linkOnPaste: true, HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" } },
  }),
  Highlight,
  Typography,
  Image.configure({ allowBase64: true }),
  TaskList,
  DueTaskItem.configure({ nested: true }),
  TableKit.configure({ table: { resizable: false } }),
  WikiLink,
  Attachment,
  Placeholder.configure({ placeholder }),
];
