import type { ReactNode } from "react";

import type { MenuCounts, Permission } from "@/config/menu";

import { BrandMark } from "./brand-mark";
import { NavMenu } from "./nav-menu";
import { SkipLink } from "./skip-link";
import { TopBar } from "./top-bar";

/**
 * The signed-in layout. From 1024px a static 280px sidebar that always shows words next to icons.
 * Below that, the top bar's Menu button opens the same menu in a drawer.
 */
export function AppShell({
  permissions,
  counts,
  user,
  labels,
  children,
}: {
  /** Sub-admin permissions; null for the platform owner. Only plain data crosses to the client. */
  permissions: readonly Permission[] | null;
  counts: MenuCounts;
  user: { name: string; email: string };
  labels: { skipToContent: string; brand: string; panel: string };
  children: ReactNode;
}) {
  return (
    <>
      <SkipLink label={labels.skipToContent} />
      <div className="min-h-dvh lg:grid lg:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-e border-outline bg-surface lg:flex">
          <div className="flex min-h-topbar items-center border-b border-outline px-6">
            <BrandMark title={labels.brand} subtitle={labels.panel} />
          </div>
          <NavMenu permissions={permissions} counts={counts} idPrefix="sidebar-menu" />
        </aside>
        <div className="flex min-w-0 flex-col">
          <TopBar permissions={permissions} counts={counts} user={user} />
          <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-content flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
