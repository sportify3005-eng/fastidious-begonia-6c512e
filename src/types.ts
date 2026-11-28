import type { AppearanceSettings } from "./design/theme";

export interface Note {
  id: string;
  title: string;
  html: string;
  text: string;
  createdAt: number;
  updatedAt: number;
  folderId: string | null;
  tags: string[];
  pinned: boolean;
  favorite: boolean;
  archived: boolean;
  trashedAt: number | null;
  color: string | null;
  locked: boolean;
  reminderAt: number | null;
  sample?: boolean;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  color: string;
  icon: string;
  createdAt: number;
}
export interface Tag {
  id: string;
  name: string;
  color: string;
}
export interface Template {
  id: string;
  name: string;
  description: string;
  icon: string;
  html: string;
  builtin?: boolean;
}
export interface Version {
  id: string;
  noteId: string;
  at: number;
  title: string;
  html: string;
  words: number;
}
export interface VersionDoc {
  noteId: string;
  items: Version[];
}

export type ViewMode = "list" | "compact" | "grid";
export type SortBy = "updated" | "created" | "title";

export interface Settings extends AppearanceSettings {
  onboarded: boolean;
  haptics: boolean;
  viewMode: ViewMode;
  sortBy: SortBy;
  sortDir: "asc" | "desc";
  recentSearches: string[];
  trashDays: number; // 0 = never
  // editor defaults
  editorFontScale: number;
  defaultFolderId: string | null;
  startWith: "title" | "body";
  showCounts: boolean;
  spellcheck: boolean;
  checkedToBottom: boolean;
  // security
  passcodeHash: string | null;
  passcodeSalt: string | null;
  biometricId: string | null;
  lockOnLaunch: boolean;
  autoLockSec: number; // 0 = immediately on background
  hideLockedPreviews: boolean;
  // reminders
  remindersEnabled: boolean;
  defaultReminderTime: string; // HH:MM
  lastBackup: number | null;
}

export const DEFAULT_SETTINGS: Settings = {
  themeId: "mist",
  accentId: "blue",
  appearance: "system",
  font: "system",
  fontScale: 1,
  density: "comfortable",
  reduceTransparency: false,
  reduceMotion: false,
  onboarded: false,
  haptics: true,
  viewMode: "list",
  sortBy: "updated",
  sortDir: "desc",
  recentSearches: [],
  trashDays: 30,
  editorFontScale: 1,
  defaultFolderId: null,
  startWith: "title",
  showCounts: true,
  spellcheck: true,
  checkedToBottom: false,
  passcodeHash: null,
  passcodeSalt: null,
  biometricId: null,
  lockOnLaunch: true,
  autoLockSec: 60,
  hideLockedPreviews: true,
  remindersEnabled: true,
  defaultReminderTime: "09:00",
  lastBackup: null,
};

export type Scope =
  | { kind: "all" }
  | { kind: "favorites" }
  | { kind: "folder"; id: string }
  | { kind: "tag"; id: string }
  | { kind: "archive" }
  | { kind: "trash" };

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
}
