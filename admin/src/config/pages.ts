import type { MessageKey } from "@/i18n/types";

/**
 * Every page of the signed-in area, by id. `path` has no language prefix.
 * The top bar title and each page's PageHeader read their words from here.
 */
export const appPages = {
  dashboard: { path: "/dashboard", titleKey: "pages.dashboard.title", descriptionKey: "pages.dashboard.description" },
  accounts: { path: "/accounts", titleKey: "pages.accounts.title", descriptionKey: "pages.accounts.description" },
  companies: { path: "/companies", titleKey: "pages.companies.title", descriptionKey: "pages.companies.description" },
  packages: { path: "/packages", titleKey: "pages.packages.title", descriptionKey: "pages.packages.description" },
  deleteRequests: {
    path: "/delete-requests",
    titleKey: "pages.deleteRequests.title",
    descriptionKey: "pages.deleteRequests.description",
  },
  subAdmins: { path: "/sub-admins", titleKey: "pages.subAdmins.title", descriptionKey: "pages.subAdmins.description" },
  roles: { path: "/roles", titleKey: "pages.roles.title", descriptionKey: "pages.roles.description" },
  sendNotification: {
    path: "/send-notification",
    titleKey: "pages.sendNotification.title",
    descriptionKey: "pages.sendNotification.description",
  },
  sendEmail: { path: "/send-email", titleKey: "pages.sendEmail.title", descriptionKey: "pages.sendEmail.description" },
  news: { path: "/news", titleKey: "pages.news.title", descriptionKey: "pages.news.description" },
  announcements: {
    path: "/announcements",
    titleKey: "pages.announcements.title",
    descriptionKey: "pages.announcements.description",
  },
  chat: { path: "/chat", titleKey: "pages.chat.title", descriptionKey: "pages.chat.description" },
  support: { path: "/support", titleKey: "pages.support.title", descriptionKey: "pages.support.description" },
  feedback: { path: "/feedback", titleKey: "pages.feedback.title", descriptionKey: "pages.feedback.description" },
  notes: { path: "/notes", titleKey: "pages.notes.title", descriptionKey: "pages.notes.description" },
  sos: { path: "/sos", titleKey: "pages.sos.title", descriptionKey: "pages.sos.description" },
  incidentTypes: {
    path: "/incident-types",
    titleKey: "pages.incidentTypes.title",
    descriptionKey: "pages.incidentTypes.description",
  },
  policies: { path: "/policies", titleKey: "pages.policies.title", descriptionKey: "pages.policies.description" },
  pages: { path: "/pages", titleKey: "pages.pages.title", descriptionKey: "pages.pages.description" },
  notifications: {
    path: "/notifications",
    titleKey: "pages.notifications.title",
    descriptionKey: "pages.notifications.description",
  },
  settings: { path: "/settings", titleKey: "pages.settings.title", descriptionKey: "pages.settings.description" },
  profile: { path: "/profile", titleKey: "pages.profile.title", descriptionKey: "pages.profile.description" },
  password: { path: "/profile/password", titleKey: "pages.password.title", descriptionKey: "pages.password.description" },
  twoStep: { path: "/profile/two-step", titleKey: "pages.twoStep.title", descriptionKey: "pages.twoStep.description" },
  changeEmail: {
    path: "/profile/email",
    titleKey: "pages.changeEmail.title",
    descriptionKey: "pages.changeEmail.description",
  },
  changeMobile: {
    path: "/profile/mobile",
    titleKey: "pages.changeMobile.title",
    descriptionKey: "pages.changeMobile.description",
  },
  design: { path: "/design", titleKey: "pages.design.title", descriptionKey: "pages.design.description" },
} as const satisfies Record<string, { path: `/${string}`; titleKey: MessageKey; descriptionKey: MessageKey }>;

export type AppPageId = keyof typeof appPages;

/** Finds the page for a path without language prefix: `/companies/12` → companies. */
export function findAppPage(path: string): AppPageId | undefined {
  const ids = Object.keys(appPages) as AppPageId[];
  return ids
    .filter((id) => path === appPages[id].path || path.startsWith(`${appPages[id].path}/`))
    .sort((a, b) => appPages[b].path.length - appPages[a].path.length)[0];
}
