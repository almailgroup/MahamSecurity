import type { LucideIcon } from "lucide-react";
import {
  Building2,
  FileText,
  Globe,
  LayoutDashboard,
  LifeBuoy,
  Mail,
  Megaphone,
  MessageCircle,
  MessageSquareHeart,
  Newspaper,
  NotebookPen,
  Package,
  Send,
  Settings,
  ShieldCheck,
  Siren,
  TriangleAlert,
  UserSearch,
  UserX,
  Users,
} from "lucide-react";

import type { MessageKey } from "@/i18n/types";

import { canAccess, pageAccess, type AccessRule, type Viewer } from "./access";
import { appPages, type AppPageId } from "./pages";

/**
 * Counts that menu items show in a pill. `deleteRequests` and `support` come from
 * GET /dashboard/today-attendance-summary; `chat` from the chat socket (a later batch);
 * `notifications` is the bell in the top bar.
 */
export type CountKey = "deleteRequests" | "support" | "chat" | "notifications";

export type MenuCounts = Partial<Record<CountKey, number>>;

export type MenuItem = {
  id: AppPageId;
  /** Path without the language prefix. */
  href: `/${string}`;
  labelKey: MessageKey;
  icon: LucideIcon;
  /** Who sees the item: the same rule that guards the page (`pageAccess`). */
  rule: AccessRule;
  countKey?: CountKey;
};

export type MenuGroup = {
  id: string;
  labelKey: MessageKey;
  items: MenuItem[];
};

function item(id: AppPageId, labelKey: MessageKey, icon: LucideIcon, countKey?: CountKey): MenuItem {
  const entry: MenuItem = { id, href: appPages[id].path, labelKey, icon, rule: pageAccess[id] };
  return countKey ? { ...entry, countKey } : entry;
}

/** The main menu: the static sidebar on wide screens and the drawer on narrow ones. */
export const menu: MenuGroup[] = [
  {
    id: "overview",
    labelKey: "nav.groups.overview",
    items: [item("dashboard", "nav.dashboard", LayoutDashboard), item("accounts", "nav.accounts", UserSearch)],
  },
  {
    id: "customers",
    labelKey: "nav.groups.customers",
    items: [
      item("companies", "nav.companies", Building2),
      item("packages", "nav.packages", Package),
      item("deleteRequests", "nav.deleteRequests", UserX, "deleteRequests"),
    ],
  },
  {
    id: "team",
    labelKey: "nav.groups.team",
    items: [item("subAdmins", "nav.subAdmins", Users), item("roles", "nav.roles", ShieldCheck)],
  },
  {
    id: "messages",
    labelKey: "nav.groups.messages",
    items: [
      item("sendNotification", "nav.sendNotification", Send),
      item("sendEmail", "nav.sendEmail", Mail),
      item("news", "nav.news", Newspaper),
      item("announcements", "nav.announcements", Megaphone),
      item("chat", "nav.chat", MessageCircle, "chat"),
      item("support", "nav.support", LifeBuoy, "support"),
      item("feedback", "nav.feedback", MessageSquareHeart),
      item("notes", "nav.notes", NotebookPen),
    ],
  },
  {
    id: "safety",
    labelKey: "nav.groups.safety",
    items: [item("sos", "nav.sos", Siren), item("incidentTypes", "nav.incidentTypes", TriangleAlert)],
  },
  {
    id: "content",
    labelKey: "nav.groups.content",
    items: [item("policies", "nav.policies", FileText), item("pages", "nav.pages", Globe)],
  },
  {
    id: "settings",
    labelKey: "nav.groups.settings",
    items: [item("settings", "nav.settings", Settings)],
  },
];

/** Items this person may see, by the same rules as the page guards. Empty groups are dropped. */
export function visibleMenu(groups: MenuGroup[], viewer: Viewer): MenuGroup[] {
  return groups
    .map((group) => ({ ...group, items: group.items.filter((entry) => canAccess(viewer, entry.rule)) }))
    .filter((group) => group.items.length > 0);
}

/** True when the item is the current page or one of its sub-pages. */
export function isActiveItem(href: string, pathWithoutLocale: string): boolean {
  return pathWithoutLocale === href || pathWithoutLocale.startsWith(`${href}/`);
}
