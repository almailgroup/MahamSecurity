"use client"

import { ModeSwitch } from "@/components/common/moodSwitch";
import UserMenu from "@/components/layout/userMenu";
import SheetMenu from "@/components/layout/SheetMenu";
import { SwitchLanguage } from "../common/SwitchLanguage";
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"
import NotificationDropdown from "../common/NotificationDropdown";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";

interface NavbarProps {
  title: string;
}

export function Navbar({ title }: NavbarProps) {
  const params = useParams() as { lng: string ,webUser: string};
  const { lng , webUser} = params;
  const { t } = useTranslation(lng, "validations")
  const useStore = useAuthStore();
  const { adminData } = useStore();

  return (
    <header className="sticky top-0 z-[11] w-full bg-white dark:bg-sidebar">
      <div className="mx-4 sm:mx-8 flex h-14 items-center">
        <div className="flex items-center space-x-4 lg:space-x-0">
          <SheetMenu />
          <h1 className="font-bold">{title}</h1>
        </div>
        <div className="flex flex-1 items-center space-x-2 justify-end">
          {![UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData?.userType) && (
            <NotificationDropdown t={t} webUser={webUser} lng={lng} />
          )}
          <SwitchLanguage />
          <ModeSwitch />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
