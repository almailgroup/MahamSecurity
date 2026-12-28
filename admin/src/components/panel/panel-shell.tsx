import type { ReactNode } from "react";

import { SosAlerts } from "@/app/[lng]/(app)/dashboard/sos-alerts";
import { RealtimeProvider } from "@/components/realtime/realtime-provider";
import { BrandMark } from "@/components/shell/brand-mark";
import { ShellEvents } from "@/components/shell/shell-events";
import { ShellStateProvider } from "@/components/shell/shell-state";
import { SkipLink } from "@/components/shell/skip-link";
import type { ShellUser } from "@/components/shell/user-menu";
import type { Viewer } from "@/config/access";
import type { PanelName } from "@/config/company-panel";

import { PanelNav } from "./panel-nav";
import { PanelTopBar } from "./panel-top-bar";

/**
 * The Company and Site panel layout, built from the Admin shell's parts: the same sidebar (from
 * 1024px) and drawer, top bar, live socket and its events (sign-out, role change, notifications).
 * The header shows the company's name; SOS alerts arriving now show as a red banner on every page.
 */
export function PanelShell({
  panel,
  viewer,
  notifications,
  user,
  socketUrl,
  labels,
  showSos,
  children,
}: {
  panel: PanelName;
  viewer: Viewer;
  notifications: number;
  user: ShellUser;
  socketUrl: string | null;
  labels: { skipToContent: string; brand: string; subtitle: string };
  showSos: boolean;
  children: ReactNode;
}) {
  return (
    <RealtimeProvider socketUrl={socketUrl}>
      <ShellStateProvider viewer={viewer} counts={{ notifications }}>
        <ShellEvents />
        <SkipLink label={labels.skipToContent} />
        <div className="min-h-dvh lg:grid lg:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]">
          <div className="hidden border-e border-outline bg-surface lg:block">
            <aside className="sticky top-0 flex h-dvh flex-col overflow-y-auto">
              <div className="flex min-h-topbar flex-none items-center border-b border-outline px-6">
                <BrandMark title={labels.brand} subtitle={labels.subtitle} />
              </div>
              <PanelNav panel={panel} idPrefix="sidebar-menu" />
            </aside>
          </div>
          <div className="flex min-w-0 flex-col">
            <PanelTopBar panel={panel} user={user} brand={labels.brand} subtitle={labels.subtitle} />
            <main
              id="main-content"
              tabIndex={-1}
              className="mx-auto flex w-full max-w-content flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
            >
              {showSos ? <SosAlerts sosHref={null} /> : null}
              <div>{children}</div>
            </main>
          </div>
        </div>
      </ShellStateProvider>
    </RealtimeProvider>
  );
}
