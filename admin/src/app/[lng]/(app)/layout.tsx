import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AppShell } from "@/components/shell/app-shell";
import { isOwner, pageAccess, canAccess } from "@/config/access";
import { dashboardPath, panelOfUserType } from "@/config/panels";
import { getI18n } from "@/i18n/server";
import { photoUrl, requireSession, thumbnailUrl, viewerOf } from "@/server/auth";
import { getServerSettings } from "@/server/settings";
import { loadMenuCounts, loadNotificationCount } from "@/server/shell";

function socketUrl(): string | null {
  try {
    return getServerSettings().socketUrl || null;
  } catch {
    return null;
  }
}

/**
 * Every signed-in page sits in the AppShell: the person from the session, the menu filtered by
 * their role, the badge counts and the bell from the backend, and the live socket.
 */
export default async function SignedInLayout({ children }: { children: ReactNode }) {
  const session = await requireSession();
  const { t, locale } = await getI18n();
  // Only admin accounts (1, 2); a company or site account opens its own panel.
  const own = panelOfUserType(session.user.userType);
  if (own !== "admin") redirect(own ? `/${locale}${dashboardPath(own)}` : `/${locale}/login`);
  const viewer = viewerOf(session);
  const [counts, notifications] = await Promise.all([loadMenuCounts(), loadNotificationCount(session)]);
  return (
    <AppShell
      viewer={viewer}
      counts={{ ...counts, notifications }}
      user={{
        name: session.user.name,
        email: session.user.email,
        photo: photoUrl(session),
        thumb: thumbnailUrl(session),
        roleLabel: isOwner(viewer) ? t("shell.role") : t("shell.roleSubAdmin"),
        canChangePassword: canAccess(viewer, pageAccess.password),
      }}
      socketUrl={socketUrl()}
      labels={{ skipToContent: t("a11y.skipToContent"), brand: t("app.brand"), panel: t("app.panel") }}
    >
      {children}
    </AppShell>
  );
}
