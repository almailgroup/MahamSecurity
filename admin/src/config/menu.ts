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
  UserRoundCheck,
  UserX,
  Users,
} from "lucide-react";

import type { MessageKey } from "@/i18n/types";

import { appPages, type AppPageId } from "./pages";

/** Counts that menu items can show in a pill. Filled from the backend in a later batch. */
export type CountKey =
  | "activationRequests"
  | "deleteRequests"
  | "support"
  | "chat"
  | "sos"
  | "feedback"
  | "notifications";

export type MenuCounts = Partial<Record<CountKey, number>>;

/**
 * Sub-admin permission keys. Later batches map them to the backend's permissions and hide
 * menu items the signed-in sub admin may not use. The platform owner sees everything.
 */
export type Permission =
  | "companies"
  | "packages"
  | "activationRequests"
  | "deleteRequests"
  | "subAdmins"
  | "roles"
  | "notifications"
  | "emails"
  | "news"
  | "announcements"
  | "chat"
  | "support"
  | "feedback"
  | "notes"
  | "sos"
  | "incidentTypes"
  | "policies"
  | "pages"
  | "settings";

export type MenuItem = {
  id: AppPageId;
  /** Path without the language prefix. */
  href: `/${string}`;
  labelKey: MessageKey;
  icon: LucideIcon;
  /** The item shows when the person has any of these permissions. No list: everyone sees it. */
  permission?: Permission[];
  countKey?: CountKey;
};

export type MenuGroup = {
  id: string;
  labelKey: MessageKey;
  items: MenuItem[];
};

function item(
  id: AppPageId,
  labelKey: MessageKey,
  icon: LucideIcon,
  extra: Pick<MenuItem, "permission" | "countKey"> = {},
): MenuItem {
  return { id, href: appPages[id].path, labelKey, icon, ...extra };
}

/** The main menu: the static sidebar on wide screens and the drawer on narrow ones. */
export const menu: MenuGroup[] = [
  {
    id: "overview",
    labelKey: "nav.groups.overview",
    items: [item("dashboard", "nav.dashboard", LayoutDashboard)],
  },
  {
    id: "customers",
    labelKey: "nav.groups.customers",
    items: [
      item("companies", "nav.companies", Building2, { permission: ["companies"] }),
      item("packages", "nav.packages", Package, { permission: ["packages"] }),
      item("activationRequests", "nav.activationRequests", UserRoundCheck, {
        permission: ["activationRequests"],
        countKey: "activationRequests",
      }),
      item("deleteRequests", "nav.deleteRequests", UserX, {
        permission: ["deleteRequests"],
        countKey: "deleteRequests",
      }),
    ],
  },
  {
    id: "team",
    labelKey: "nav.groups.team",
    items: [
      item("subAdmins", "nav.subAdmins", Users, { permission: ["subAdmins"] }),
      item("roles", "nav.roles", ShieldCheck, { permission: ["roles"] }),
    ],
  },
  {
    id: "messages",
    labelKey: "nav.groups.messages",
    items: [
      item("sendNotification", "nav.sendNotification", Send, { permission: ["notifications"] }),
      item("sendEmail", "nav.sendEmail", Mail, { permission: ["emails"] }),
      item("news", "nav.news", Newspaper, { permission: ["news"] }),
      item("announcements", "nav.announcements", Megaphone, { permission: ["announcements"] }),
      item("chat", "nav.chat", MessageCircle, { permission: ["chat"], countKey: "chat" }),
      item("support", "nav.support", LifeBuoy, { permission: ["support"], countKey: "support" }),
      item("feedback", "nav.feedback", MessageSquareHeart, { permission: ["feedback"], countKey: "feedback" }),
      item("notes", "nav.notes", NotebookPen, { permission: ["notes"] }),
    ],
  },
  {
    id: "safety",
    labelKey: "nav.groups.safety",
    items: [
      item("sos", "nav.sos", Siren, { permission: ["sos"], countKey: "sos" }),
      item("incidentTypes", "nav.incidentTypes", TriangleAlert, { permission: ["incidentTypes"] }),
    ],
  },
  {
    id: "content",
    labelKey: "nav.groups.content",
    items: [
      item("policies", "nav.policies", FileText, { permission: ["policies"] }),
      item("pages", "nav.pages", Globe, { permission: ["pages"] }),
    ],
  },
  {
    id: "settings",
    labelKey: "nav.groups.settings",
    items: [item("settings", "nav.settings", Settings, { permission: ["settings"] })],
  },
];

/**
 * Items this person may see. `null` permissions means the platform owner: everything.
 * Groups left empty are dropped.
 */
export function visibleMenu(groups: MenuGroup[], permissions: readonly Permission[] | null): MenuGroup[] {
  if (permissions === null) return groups;
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((entry) => !entry.permission || entry.permission.some((p) => permissions.includes(p))),
    }))
    .filter((group) => group.items.length > 0);
}

/** True when the item is the current page or one of its sub-pages. */
export function isActiveItem(href: string, pathWithoutLocale: string): boolean {
  return pathWithoutLocale === href || pathWithoutLocale.startsWith(`${href}/`);
}
