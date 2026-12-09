import type { ReactNode } from "react";

import { AppShell } from "@/components/shell/app-shell";
import { getI18n } from "@/i18n/server";
import { getStubMenuCounts, stubUser } from "@/lib/stubs";

/** Every signed-in page sits in the AppShell. Counts and user are stubs until the API client exists. */
export default async function SignedInLayout({ children }: { children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <AppShell
      permissions={null}
      counts={getStubMenuCounts()}
      user={stubUser}
      labels={{ skipToContent: t("a11y.skipToContent"), brand: t("app.brand"), panel: t("app.panel") }}
    >
      {children}
    </AppShell>
  );
}
