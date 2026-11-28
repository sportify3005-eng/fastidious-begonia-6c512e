import type { LucideIcon } from "lucide-react";
import {
  Bookmark, BookOpen, Briefcase, Calendar, Camera, CircleCheck, Code, Coffee, FileText, Folder, GraduationCap, Heart, House, Lightbulb, Music,
  Plane, ShoppingBag, Star, Users,
} from "lucide-react";
import { cn } from "@/utils/cn";

/** One icon family, one stroke weight (1.75), optically matched to text. */
export function Icon({ icon: I, size = 20, className, strokeWidth = 1.75, style }: { icon: LucideIcon; size?: number; className?: string; strokeWidth?: number; style?: React.CSSProperties }) {
  return <I size={size} strokeWidth={strokeWidth} className={cn("shrink-0", className)} style={style} aria-hidden />;
}

export const FOLDER_ICONS: Record<string, LucideIcon> = {
  folder: Folder, home: House, briefcase: Briefcase, book: BookOpen, heart: Heart, star: Star, lightbulb: Lightbulb, plane: Plane,
  camera: Camera, music: Music, coffee: Coffee, graduation: GraduationCap, bag: ShoppingBag, code: Code, file: FileText, users: Users,
  check: CircleCheck, calendar: Calendar, bookmark: Bookmark,
};
export const FOLDER_ICON_KEYS = ["folder", "home", "briefcase", "book", "lightbulb", "heart", "star", "plane", "camera", "music", "coffee", "graduation", "bag", "code"];
export const folderIcon = (k?: string) => FOLDER_ICONS[k ?? "folder"] ?? Folder;
