"use client";

import { logout } from "@/actions/authAction";
import { getMenuList } from "@/components/data/menuData";
import { CollapseMenuButton } from "@/components/layout/CollapseMenuButton";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useGlobalContext } from "@/providers/GlobalContextProvider";
import { Ellipsis, LogOut } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import { authStore } from "@/context/AuthProvider";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { useState } from "react";
import Swal from "sweetalert2";
import { useTranslation } from "@/i18n/client";

interface MenuProps {
  isOpen?: boolean
}

export function Menu({ isOpen }: MenuProps) {
  const { lng } = useParams();
  const { t } = useTranslation(lng);
  const pathname = usePathname();
  const route = useRouter();
  const menuList = getMenuList(pathname);
  const { removeAdminData } = authStore();
  const { state: { sidebarToogleFlag, loading } } = useGlobalContext()
  const [isCollapsed, setIsCollapsed] = useState<boolean>();
  const [activeCollapseValue, setActiveCollaseValue] = useState<string | null>(null);
  const [activeInnerCollapseValue, setActiveInnerCollaseValue] = useState<string | null>(null);

  const { mutateAsync: logoutApi } = useMutation(
    async () => {
      return await logout();
    },
    {
      onSuccess: (res) => {
        const message = res?.message;
        removeAdminData();
        route.push(`/${lng}/auth/login`);
        toast.success(message);
      },
      onError: (error: any) => {
        const errorMessage = error?.data.error;
        if (errorMessage) {
          toast.error(errorMessage);
        } else {
          toast.error("Something went wrong! Please try again");
        }
      },
    }
  );

  // const LogOutUser = async () => {
  //   const result = await Swal.fire({
  //     title: t("general_module.logout_confirmation_title"),
  //     text: t("general_module.logout_confirmation_message"),
  //     icon: "warning",
  //     showCancelButton: true,
  //     confirmButtonColor: "#3085d6",
  //     cancelButtonColor: "#d33",
  //     confirmButtonText: "Yes",
  //   });

  //   if (result.isConfirmed) {
  //     await logoutApi();
  //   }
  // };
  const LogOutUser = async () => {
    await Swal.fire({
      title: t("general_module.logout_confirmation_title"),
      text: t("general_module.logout_confirmation_message"),
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes",
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      preConfirm: async () => {
        try {
          await logoutApi();
        } catch (error: any) {
          Swal.showValidationMessage(
            error?.message || "Logout failed. Please try again."
          );
        }
      },
    });
  };

  // useEffect(() => {
  //   Dispatch({ type: GlobalActionType.TOGGLE_SIDEBAR, payload: { toogleValue: true } });
  // }, [isOpen])

  const handleCollapse = (value: string) => {
    if (value !== activeCollapseValue) {
      setActiveCollaseValue(value)
    } else {
      setActiveCollaseValue(null)
    }
  }

  return (
    <ScrollArea className="[&>div>div[style]]:!block">
      <nav className="mt-8 h-full w-full">
        <ul className="flex flex-col min-h-[calc(100vh-48px-36px-16px-32px)] lg:min-h-[calc(100vh-32px-40px-36px)] items-start space-y-1 px-2">
          {menuList.map(({ groupLabel, menus }, index) => (
            <li className={cn("w-full", groupLabel ? "pt-5" : "")} key={index}>
              {
                groupLabel === "" ? <></> :
                  (sidebarToogleFlag && groupLabel) || sidebarToogleFlag === undefined ? (
                    <p className="text-sm font-medium text-white px-4 pb-2 max-w-[248px] truncate">
                      {groupLabel}
                    </p>
                  ) : !sidebarToogleFlag && sidebarToogleFlag !== undefined && groupLabel ? (
                    <TooltipProvider>
                      <Tooltip delayDuration={100}>
                        <TooltipTrigger className="w-full">
                          <div className="w-full flex justify-center items-center text-white">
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
              {menus.map(
                ({ href, label, icon: Icon, active, submenus }, index) =>
                  submenus.length === 0 ? (
                    <div className="w-full" key={index}>
                      <TooltipProvider disableHoverableContent>
                        <Tooltip delayDuration={100}>
                          <TooltipTrigger asChild>
                            <Button
                              variant={active ? "white" : "ghost"}
                              className={cn("w-full justify-start h-10 mb-1 text-white/80 hover:text-white bg-opacity-30 hover:bg-primary/30", active ? "text-white" : "")}
                              asChild
                            >
                              <Link href={`/${lng}/${href}`}>
                                <span
                                  className={cn(sidebarToogleFlag === false ? "" : "me-4")}
                                >
                                  <Icon size={18} />
                                </span>
                                <p
                                  className={cn(
                                    "max-w-[200px] truncate",
                                    sidebarToogleFlag === false
                                      ? "-translate-x-96 opacity-0"
                                      : "translate-x-0 opacity-100"
                                  )}
                                >
                                  {label}
                                </p>
                              </Link>
                            </Button>
                          </TooltipTrigger>
                          {sidebarToogleFlag === false && (
                            <TooltipContent side="right">
                              {label}
                            </TooltipContent>
                          )}
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  ) : (
                    <div className="w-full" key={index}>
                      <CollapseMenuButton
                        icon={Icon}
                        handleCollapse={handleCollapse}
                        activeCollapseValue={activeCollapseValue}
                        activeInnerCollapseValue={activeInnerCollapseValue}
                        setActiveInnerCollaseValue={setActiveInnerCollaseValue}
                        label={label}
                        active={active}
                        submenus={submenus}
                        isOpen={sidebarToogleFlag}
                      />
                    </div>
                  )
              )}
            </li>
          ))}
          <li className="w-full grow flex items-end">
            <TooltipProvider disableHoverableContent>
              <Tooltip delayDuration={100}>
                <TooltipTrigger asChild>
                  <Button
                    onClick={() => { LogOutUser() }}
                    variant="default"
                    className="w-full justify-center h-10 mt-5 text-white bg-white/20 hover:bg-primary"
                  >
                    <span className={cn(sidebarToogleFlag === false ? "" : "me-4")}>
                      <LogOut size={18} />
                    </span>
                    <p
                      className={cn(
                        "whitespace-nowrap",
                        sidebarToogleFlag === false ? "opacity-0 hidden" : "opacity-100"
                      )}
                    >
                      {t("general_module.sign_out")}
                    </p>
                  </Button>
                </TooltipTrigger>
                {sidebarToogleFlag === false && (
                  <TooltipContent side="right">{t("general_module.sign_out")}</TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          </li>
        </ul>
      </nav>
    </ScrollArea>
  );
}
