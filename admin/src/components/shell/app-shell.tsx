import type { ReactNode } from "react";

import type { Viewer } from "@/config/access";
import type { MenuCounts } from "@/config/menu";

import { ChatUnreadSync } from "../comms/chat-unread-sync";
import { RealtimeProvider } from "../realtime/realtime-provider";
import { BrandMark } from "./brand-mark";
import { NavMenu } from "./nav-menu";
import { ShellEvents } from "./shell-events";
import { ShellStateProvider } from "./shell-state";
import { SkipLink } from "./skip-link";
import { TopBar } from "./top-bar";
import type { ShellUser } from "./user-menu";

/**
 * The signed-in layout. From 1024px a static 280px sidebar that always shows words next to icons.
 * Below that, the top bar's Menu button opens the same menu in a drawer.
 */
export function AppShell({
  viewer,
  counts,
  user,
  socketUrl,
  labels,
  children,
}: {
  /** Who is signed in, for the menu rules. Only plain data crosses to the browser. */
  viewer: Viewer;
  /** Menu badges and the bell. */
  counts: MenuCounts;
  user: ShellUser;
  /** Socket.IO address (server setting), or null to work without live updates. */
  socketUrl: string | null;
  labels: { skipToContent: string; brand: string; panel: string };
  children: ReactNode;
}) {
  return (
    <RealtimeProvider socketUrl={socketUrl}>
      <ShellStateProvider viewer={viewer} counts={counts}>
        <ShellEvents />
        <ChatUnreadSync />
        <SkipLink label={labels.skipToContent} />
        <div className="min-h-dvh lg:grid lg:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]">
          {/* The outer column keeps the white sidebar background down the whole page; the menu itself stays in view. */}
          <div className="hidden border-e border-outline bg-surface lg:block">
            <aside className="sticky top-0 flex h-dvh flex-col overflow-y-auto">
              <div className="flex min-h-topbar flex-none items-center border-b border-outline px-6">
                <BrandMark title={labels.brand} subtitle={labels.panel} />
              </div>
              <NavMenu idPrefix="sidebar-menu" />
            </aside>
          </div>
          <div className="flex min-w-0 flex-col">
            <TopBar user={user} />
            <main
              id="main-content"
              tabIndex={-1}
              className="mx-auto w-full max-w-content flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
            >
              {children}
            </main>
          </div>
        </div>
      </ShellStateProvider>
    </RealtimeProvider>
  );
}
