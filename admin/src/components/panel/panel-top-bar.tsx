"use client";

import { Bell, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

import { BrandMark } from "@/components/shell/brand-mark";
import { Drawer } from "@/components/shell/drawer";
import { useShellState } from "@/components/shell/shell-state";
import type { ShellUser } from "@/components/shell/user-menu";
import { CountBadge } from "@/components/ui/status-badge";
import { findPanelPage, panelPages, type PanelName } from "@/config/company-panel";
import { useI18n } from "@/i18n/client";
import { localizePath, stripLocale } from "@/i18n/config";

import { PanelNav } from "./panel-nav";
import { PanelUserMenu } from "./panel-user-menu";

/**
 * The panel's top bar: page title, the bell (its count; it opens the panel's notifications page)
 * and the person's menu. Below 1024px also the Menu button and drawer.
 */
export function PanelTopBar({
  panel,
  user,
  brand,
  subtitle,
}: {
  panel: PanelName;
  user: ShellUser;
  brand: string;
  subtitle: string;
}) {
  const { t, locale } = useI18n();
  const pathname = usePathname() ?? "/";
  const pageId = findPanelPage(stripLocale(pathname));
  const title = pageId ? t(panelPages[pageId].titleKey) : subtitle;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { counts } = useShellState();
  const notifications = counts.notifications ?? 0;

  return (
    <header className="sticky top-0 z-30 border-b border-outline bg-surface/85 backdrop-blur-md">
      <div className="flex min-h-topbar items-center gap-2 px-4 py-2 sm:gap-3 sm:px-6 lg:px-8">
        <button
          ref={menuButtonRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
          className="inline-flex min-h-control-md flex-none items-center gap-2 rounded-control border-[1.5px] border-outline-strong/50 bg-surface px-4 text-label font-semibold text-fg shadow-[0_1px_2px_rgb(15_23_42/0.06)] hover:border-outline-strong hover:bg-surface-muted lg:hidden cursor-pointer"
        >
          <Menu aria-hidden="true" className="size-5" strokeWidth={2.25} />
          <span>{t("shell.menu")}</span>
        </button>

        <p className="min-w-0 flex-1 text-bar font-semibold text-fg">
          <span className="max-[399px]:hidden">{title}</span>
        </p>

        <Link
          href={localizePath(locale, panel === "site" ? "/site/notifications" : "/company/notifications")}
          aria-label={t("panel.bell", { count: notifications })}
          className="relative inline-flex min-h-control-md min-w-control-md flex-none items-center justify-center gap-2 rounded-control px-2 text-label font-semibold text-fg hover:bg-surface-muted lg:px-3"
        >
          <Bell aria-hidden="true" className="size-icon-lg" strokeWidth={2} />
          <span className="hidden lg:inline">{t("shell.notifications")}</span>
          <CountBadge count={notifications} className="absolute -top-0.5 -end-0.5 lg:static" />
        </Link>

        <PanelUserMenu panel={panel} user={user} />
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        returnFocusTo={menuButtonRef}
        label={t("a11y.mainMenu")}
        closeLabel={t("a11y.closeMenu")}
        header={<BrandMark title={brand} subtitle={subtitle} />}
      >
        <PanelNav panel={panel} idPrefix="drawer-menu" onNavigate={() => setDrawerOpen(false)} />
      </Drawer>
    </header>
  );
}
