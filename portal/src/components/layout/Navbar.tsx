"use client";

import { ModeSwitch } from "@/components/common/moodSwitch";
import UserMenu from "@/components/layout/userMenu";
import SheetMenu from "@/components/layout/SheetMenu";
import { SwitchLanguage } from "../common/SwitchLanguage";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import NotificationDropdown from "../common/NotificationDropdown";
import { useAuthStore } from "@/hooks/useAuthStore";
import AnnouncementNavbarBanner from "../common/announcement/AnnouncementNavbarBanner";

interface NavbarProps {
  title: string;
}

export function Navbar({ title }: NavbarProps) {
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng, "validations");
  const useStore = useAuthStore();
  const { adminData } = useStore();

  return (
    <header className="sticky top-0 z-[11] w-full bg-white dark:bg-sidebar">
      <div className="mx-4 sm:mx-8 flex h-14 items-center">
        <div className="flex items-center gap-4 lg:gap-0">
          <SheetMenu />
          <h1 className="font-bold">{title}</h1>
        </div>
        <div className="flex flex-1 items-center justify-end gap-3">
          <AnnouncementNavbarBanner t={t} lng={lng} />
          <NotificationDropdown t={t} webUser={webUser} lng={lng} />
          <SwitchLanguage t={t} />
          <ModeSwitch t={t} />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
