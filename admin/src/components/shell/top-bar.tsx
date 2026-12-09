"use client";

import { Bell, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

import { findAppPage, appPages } from "@/config/pages";
import type { MenuCounts, Permission } from "@/config/menu";
import { useI18n } from "@/i18n/client";
import { localizePath, stripLocale } from "@/i18n/config";
import { cn } from "@/lib/cn";

import { CountBadge } from "../ui/status-badge";
import { BrandMark } from "./brand-mark";
import { Drawer } from "./drawer";
import { NavMenu } from "./nav-menu";
import { UserMenu } from "./user-menu";

/**
 * Top bar on every screen size: the page title, Notifications with a count, and the
 * person's name with a menu. Below 1024px it also has the big Menu button and the drawer.
 */
export function TopBar({
  permissions,
  counts,
  user,
}: {
  permissions: readonly Permission[] | null;
  counts: MenuCounts;
  user: { name: string; email: string };
}) {
  const { t, locale } = useI18n();
  const pathname = usePathname() ?? "/";
  const pageId = findAppPage(stripLocale(pathname));
  const title = pageId ? t(appPages[pageId].titleKey) : t("app.shortName");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const notifications = counts.notifications ?? 0;
  const onNotifications = pageId === "notifications";

  return (
    <header className="sticky top-0 z-30 border-b border-outline bg-surface">
      <div className="flex min-h-topbar items-center gap-2 px-4 py-2 sm:gap-3 sm:px-6 lg:px-8">
        <button
          ref={menuButtonRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
          className="inline-flex min-h-control-md flex-none items-center gap-2 rounded-control border-2 border-outline-strong bg-surface px-4 text-label font-semibold text-fg hover:bg-surface-muted lg:hidden cursor-pointer"
        >
          <Menu aria-hidden="true" className="size-5" strokeWidth={2.25} />
          <span>{t("shell.menu")}</span>
        </button>

        {/* Very narrow phones have no room for it; the page heading below says the same. */}
        <p className="min-w-0 flex-1 text-bar font-semibold text-fg">
          <span className="max-[399px]:hidden">{title}</span>
        </p>

        <Link
          href={localizePath(locale, "/notifications")}
          aria-label={t("a11y.notifications", { count: notifications })}
          aria-current={onNotifications ? "page" : undefined}
          className={cn(
            "relative inline-flex min-h-control-md min-w-control-md flex-none items-center justify-center gap-2 rounded-control px-2 text-label font-semibold text-fg hover:bg-surface-muted lg:px-3",
            onNotifications && "bg-surface-muted",
          )}
        >
          <Bell aria-hidden="true" className="size-icon-lg" strokeWidth={2} />
          <span className="hidden lg:inline">{t("shell.notifications")}</span>
          <CountBadge count={notifications} className="absolute -top-0.5 -end-0.5 lg:static" />
        </Link>

        <UserMenu name={user.name} email={user.email} />
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        returnFocusTo={menuButtonRef}
        label={t("a11y.mainMenu")}
        closeLabel={t("a11y.closeMenu")}
        header={<BrandMark title={t("app.brand")} subtitle={t("app.panel")} />}
      >
        <NavMenu
          permissions={permissions}
          counts={counts}
          idPrefix="drawer-menu"
          onNavigate={() => setDrawerOpen(false)}
        />
      </Drawer>
    </header>
  );
}
