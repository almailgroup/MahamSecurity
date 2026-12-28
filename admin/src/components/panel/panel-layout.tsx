import type { ReactNode } from "react";

import type { PanelName } from "@/config/company-panel";
import { canPanelAccess, companyAccess } from "@/config/company-panel";
import { canUseOwnAccount } from "@/config/own-account";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { positiveCount } from "@/lib/menu-counts";
import { photoUrl, thumbnailUrl } from "@/server/auth";
import { headerCompanyName, loadPanelProfile, requirePanelSession } from "@/server/panel";
import { getServerSettings } from "@/server/settings";
import { companyClock } from "@/server/time/load";

import { PanelShell } from "./panel-shell";

function socketUrl(): string | null {
  try {
    return getServerSettings().socketUrl || null;
  } catch {
    return null;
  }
}

/**
 * The layout of every Company or Site panel page: only that panel's account types; the person, the
 * company name and the bell's first number from GET /user/get-profile (when the role may read it).
 */
export async function PanelLayout({ panel, children }: { panel: PanelName; children: ReactNode }) {
  const { session, viewer } = await requirePanelSession(panel);
  const { t, locale } = await getI18n();
  const profile = canUseOwnAccount(viewer, "view") ? await loadPanelProfile() : null;
  const company = await headerCompanyName(session, profile);
  const role =
    session.user.userType === 3 ? t("panel.roles.owner") : session.user.userType === 4 ? t("panel.roles.staff") : t("panel.roles.site");
  return (
    <PanelShell
      panel={panel}
      viewer={viewer}
      notifications={profile?.ok ? positiveCount(profile.data?.notificationCount) : 0}
      user={{
        name: session.user.name,
        email: session.user.email,
        photo: photoUrl(session),
        thumb: thumbnailUrl(session),
        roleLabel: role,
        canChangePassword: canUseOwnAccount(viewer, "password"),
      }}
      socketUrl={socketUrl()}
      labels={{
        skipToContent: t("a11y.skipToContent"),
        brand: t("welcome.brand"),
        subtitle: company ?? t(panel === "site" ? "panel.site" : "panel.company"),
      }}
      showSos={panel === "site" || canPanelAccess(viewer, companyAccess.sos, panel)}
      sosHref={localizePath(locale, panel === "site" ? "/site/sos" : "/company/sos")}
      zone={companyClock(session).zone}
    >
      {children}
    </PanelShell>
  );
}
