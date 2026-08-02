import { Bookmark, Compass, Settings, type LucideIcon } from "lucide-react";

export const NAV_TABS: readonly { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Bagtas", icon: Compass },
  { href: "/lists", label: "Listahan", icon: Bookmark },
  { href: "/settings", label: "Settings", icon: Settings },
];
