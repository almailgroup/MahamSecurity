"use client";
import Link from "next/link";
import { LayoutGrid, LogOut, User } from "lucide-react";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useParams, useRouter } from "next/navigation";
import { useMutation } from "react-query";
import { logout } from "@/actions/authAction";
import permissionProvider from "@/context/PermissionProvider";
import Swal from "sweetalert2";
import { useTranslation } from "@/i18n/client";
import Image from "next/image";
import { handleApiError } from "@/lib/validation";
import { useContext } from "react";
import { SocketContext } from "@/context/SocketProvider";
import FingerprintJS from "@fingerprintjs/fingerprintjs";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;
type userMenuProps = {};

const UserMenu = ({ }: userMenuProps) => {
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng);
  const route = useRouter();
  const useStore = useAuthStore();
  const { removeAdminData, adminData } = useStore();
  const { permissions } = permissionProvider();
  const { chatClient } = useContext(SocketContext);

  const { mutateAsync: logoutApi } = useMutation(
    async () => {
      const fp = await FingerprintJS.load();
      const resultData = await fp.get();
      return await logout(`${webUser.toUpperCase()}-${resultData?.visitorId}`, webUser);
    },
    {
      onSuccess: (res) => {
        const errorStatus = res?.status;
        // if (errorStatus == 2) {
        //   handleApiError(res?.error);
        // } else {
        const message = res?.message;
        removeAdminData();
        route.push(`./auth/login`);
        toast.success(message);
        if (chatClient) {
          chatClient.disconnect();
        }
        // }
      },
      onError: (error: any) => { },
    }
  );

  const LogOutUser = async () => {
    await Swal.fire({
      title: t("general_module.logout_confirmation_title"),
      text: t("general_module.logout_confirmation_message"),
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: t("common.yes"),
      cancelButtonText: t("common.cancel"),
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

  const isSite = [UserType.SITES].includes(adminData.userType);
  const isCompany = [UserType.COMPANY].includes(adminData.userType);
  const isSupervisorWithPermissions = [UserType.SUPERVISOR].includes(adminData.userType) && (
    permissions.includes("company_profile_view") ||
    permissions.includes("company_changes_password") ||
    permissions.includes("company_setting_view")
  );
  const isAdmin = [UserType.ADMIN].includes(adminData.userType);
  const isSubAdminWithPermissions = [UserType.SUB_ADMIN].includes(adminData.userType) && (
    permissions.includes("admin_profile_view") ||
    permissions.includes("admin_changes_password") ||
    permissions.includes("smtp_view")
  );


  return (
    <DropdownMenu>
      <TooltipProvider disableHoverableContent>
        <Tooltip delayDuration={100}>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant="lightSecondary"
                className="relative h-8 w-8 rounded-full"
              >
                <Button
                  variant="lightSecondary"
                  className="relative h-8 w-8 rounded-full"
                >
                  <Avatar className="h-8 w-8 rounded-full overflow-hidden">
                    {adminData?.profileImage ? (
                      <Image
                        src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${adminData.profileImage}`}
                        alt="Avatar"
                        width={32}
                        height={32}
                        className="w-full h-full object-cover object-center"
                      />
                    ) : (
                      <div
                        className="flex items-center justify-center h-full w-full rounded-full font-bold text-white text-sm"
                        style={{
                          backgroundColor: "#ff4d94",
                          color: "#ccffff",
                        }}
                      >
                        {adminData?.name?.charAt(0)?.toUpperCase() || "A"}
                      </div>
                    )}
                  </Avatar>
                </Button>
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {t("general_module.profile")}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <DropdownMenuContent
        className="w-56 border-0 dark:border dark:border-primary/20 shadow-md bg-card dark:bg-sidebar"
        align={lng === "ar" ? "start" : "end"}
        forceMount
      >
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-semibold leading-none">
              {adminData?.name}
            </p>
            <p className="text-xs leading-none ">{adminData?.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            className="hover:cursor-pointer focus:bg-primary"
            asChild
          >
            <Link href={`/${lng}/${webUser}/dashboard`} className="flex items-center rtl:flex-row-reverse gap-2.5">
              <LayoutGrid className="w-4 h-4" />
              {t("general_module.dashboard")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="hover:cursor-pointer focus:bg-primary"
            asChild
          >
            <Link
              href={`/${lng}/${webUser}/google_authenticator`}
              className="flex items-center rtl:flex-row-reverse gap-2.5"
            >
              <User className="w-4 h-4" />
              {t("general_module.authenticator")}
            </Link>
          </DropdownMenuItem>
          {(isSite || isCompany || isAdmin || isSupervisorWithPermissions || isSubAdminWithPermissions) && (
            <DropdownMenuItem
              className="hover:cursor-pointer focus:bg-primary"
              asChild
            >
              <Link href={`/${lng}/${webUser}/settings`} className="flex items-center rtl:flex-row-reverse gap-2.5">
                <User className="w-4 h-4" />
                {t("general_module.settings")}
              </Link>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuItem
          className="hover:cursor-pointer focus:bg-primary rtl:flex-row-reverse gap-2.5"
          onClick={LogOutUser}
        >
          <LogOut className="w-4 h-4" />
          {t("general_module.sign_out")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default UserMenu;
