"use client";
import { useMenuList } from "@/components/data/menuData";
import { CollapseMenuButton } from "@/components/layout/CollapseMenuButton";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useGlobalContext } from "@/providers/GlobalContextProvider";
import { Ellipsis, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { toast } from "react-toastify";
import { useState } from "react";
import { useTranslation } from "@/i18n/client";
import { UserType } from "@/actions/clientCommon";
import { requestAccountDelete } from "@/actions/authAction";
import { useAuthStore } from "@/hooks/useAuthStore";
import { isRtlLanguage } from "@/i18n/settings";
import { formatSidebarBadgeCount } from "@/hooks/useSidebarPendingCounts";
import DeleteAccountConfirmModal from "@/modals/DeleteAccountConfirmModal";
import { handleApiError } from "@/lib/validation";

interface MenuProps {
  isOpen?: boolean;
}

const MenuBadge = ({ count, active }: { count?: number; active?: boolean }) => {
  const label = formatSidebarBadgeCount(count);
  if (!label) return null;
  return (
    <span
      className={cn(
        "ms-auto inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none",
        active ? "bg-white/20 text-white" : "bg-red-500 text-white"
      )}
    >
      {label}
    </span>
  );
};

export function Menu({ isOpen }: MenuProps) {
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng);
  const pathname: any = usePathname();
  const menuList = useMenuList(pathname);
  const {
    state: { sidebarToogleFlag, loading },
  } = useGlobalContext();
  const [isCollapsed, setIsCollapsed] = useState<boolean>();
  const [activeCollapseValue, setActiveCollaseValue] = useState<string | null>(null);
  const [activeInnerCollapseValue, setActiveInnerCollaseValue] = useState<string | null>(null);
  const [openDeleteAccountModal, setOpenDeleteAccountModal] = useState(false);

  const showDeleteAccountButton = [
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.GUARD,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
    UserType.SUB_ADMIN,
  ].includes(adminData?.userType);

  const handleAccountDeleteRequest = async () => {
    const response = await requestAccountDelete();
    if (response?.status === 2) {
      handleApiError(response);
      throw new Error(
        (typeof response?.error === "string" && response.error) ||
          response?.error?.error ||
          response?.error?.message ||
          t("general_module.account_delete_failed")
      );
    }
    toast.success(
      response?.message ||
        t("general_module.account_delete_request_success") ||
        "Your account deletion request has been submitted successfully."
    );
    setOpenDeleteAccountModal(false);
  };

  // useEffect(() => {
  //   Dispatch({ type: GlobalActionType.TOGGLE_SIDEBAR, payload: { toogleValue: true } });
  // }, [isOpen])

  const handleCollapse = (value: string) => {
    if (value !== activeCollapseValue) {
      setActiveCollaseValue(value);
    } else {
      setActiveCollaseValue(null);
    }
  };

  return (
    <ScrollArea className="[&>div>div[style]]:!block">
      <nav className="mt-3 pt-3 h-full w-full border-t border-primary">
        <ul className="flex flex-col min-h-[calc(100vh-53px-36px-16px-32px)] lg:min-h-[calc(100vh-33px-40px-36px)] items-start space-y-1 px-2">
          {menuList.map(({ groupLabel, menus }, index) => (
            <li className={cn("w-full", groupLabel ? "pt-5" : "")} key={index}>
              {groupLabel === "" ? (
                <></>
              ) : (sidebarToogleFlag && groupLabel) || sidebarToogleFlag === undefined ? (
                <p className="text-sm font-medium text-gray-800 dark:text-white px-4 pb-2 max-w-[248px] truncate">{groupLabel}</p>
              ) : !sidebarToogleFlag && sidebarToogleFlag !== undefined && groupLabel ? (
                <TooltipProvider>
                  <Tooltip delayDuration={100}>
                    <TooltipTrigger className="w-full">
                      <div className="w-full flex justify-center items-center text-gray-800 dark:text-white">
                        <Ellipsis className="h-5 w-5" />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="right">
                      <p>{groupLabel}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : (
                <p className="pb-2"></p>
              )}
              {menus.map(({ href, label, icon, active, submenus, badgeCount }, index) =>
                submenus.length === 0 ? (
                  <div className="w-full" key={index}>
                    <TooltipProvider disableHoverableContent>
                      <Tooltip delayDuration={100}>
                        <TooltipTrigger asChild>
                          <Button
                            variant={active ? "white" : "ghost"}
                            className={cn(
                              "w-full justify-start h-10 mb-1 gap-3",
                              active ? "text-white bg-primary hover:bg-primary hover:text-white" : "text-gray-600 dark:text-white/80 hover:text-gray-900 hover:bg-gray-100 dark:hover:text-white dark:hover:bg-primary/50",
                              isRtlLanguage(lng) ? "flex-row-reverse" : ""
                            )}
                            asChild
                          >
                            <Link
                              href={href.startsWith("/") ? href : `/${lng}/${href}`}
                              className="w-full flex items-center gap-3"
                            >
                              <span className="relative">
                                {icon}
                                {sidebarToogleFlag === false && formatSidebarBadgeCount(badgeCount) && (
                                  <span className="absolute -top-1.5 -end-1.5 inline-flex min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-semibold leading-none text-white">
                                    {formatSidebarBadgeCount(badgeCount)}
                                  </span>
                                )}
                              </span>
                              <p
                                className={cn(
                                  "max-w-[200px] truncate",
                                  sidebarToogleFlag === false
                                    ? "-translate-x-96 lg:opacity-0"
                                    : "translate-x-0 opacity-100"
                                )}
                              >
                                {label}
                              </p>
                              {sidebarToogleFlag !== false && (
                                <MenuBadge count={badgeCount} active={active} />
                              )}
                            </Link>
                          </Button>
                        </TooltipTrigger>
                        {sidebarToogleFlag === false && (
                          <TooltipContent side="right">{label}</TooltipContent>
                        )}
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                ) : (
                  <div className="w-full" key={index}>
                    <CollapseMenuButton
                      icon={icon}
                      handleCollapse={handleCollapse}
                      activeCollapseValue={activeCollapseValue}
                      activeInnerCollapseValue={activeInnerCollapseValue}
                      setActiveInnerCollaseValue={setActiveInnerCollaseValue}
                      label={label}
                      active={active}
                      badgeCount={badgeCount}
                      submenus={submenus}
                      isOpen={sidebarToogleFlag}
                      lang={lng}
                    />
                  </div>
                )
              )}
            </li>
          ))}
          {showDeleteAccountButton && (
            <li className="w-full grow flex items-end">
              <TooltipProvider disableHoverableContent>
                <Tooltip delayDuration={100}>
                  <TooltipTrigger asChild>
                    <Button
                      onClick={() => setOpenDeleteAccountModal(true)}
                      variant="default"
                      className={cn(
                        "w-full justify-center h-10 mt-5 text-gray-800 bg-gray-200 dark:text-white dark:bg-white/20 hover:text-white hover:bg-red-500 dark:hover:bg-primary gap-3",
                        isRtlLanguage(lng) ? "flex-row-reverse" : ""
                      )}
                    >
                      <span className={cn(sidebarToogleFlag === false ? "" : "")}>
                        <Trash2 size={18} />
                      </span>
                      <p
                        className={cn(
                          "whitespace-nowrap",
                          sidebarToogleFlag === false ? "opacity-0 hidden" : "opacity-100"
                        )}
                      >
                        {t("general_module.delete_acoount")}
                      </p>
                    </Button>
                  </TooltipTrigger>
                  {sidebarToogleFlag === false && (
                    <TooltipContent side="right">{t("general_module.delete_acoount")}</TooltipContent>
                  )}
                </Tooltip>
              </TooltipProvider>
            </li>
          )}
        </ul>
      </nav>
      <DeleteAccountConfirmModal
        open={openDeleteAccountModal}
        close={() => setOpenDeleteAccountModal(false)}
        onConfirm={handleAccountDeleteRequest}
        t={t}
      />
    </ScrollArea>
  );
}
