"use client";
import Link from "next/link";
import { LayoutGrid, LogOut, Settings, User } from "lucide-react";
import { toast } from "react-toastify";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { useRouter } from "next/navigation";
import { authStore } from "@/context/AuthProvider";
import useAxiosPrivate from "@/security/useAxiosPrivate";
import { useMutation } from "react-query";
import { logout } from "@/actions/authAction";
import { ImagePath } from "@/Constant";
import permissionProvider from "@/context/PermissionProvider";
import useAxiosPrivateChat from "@/security/useAxiosPrivateChat";
import Swal from "sweetalert2";
type userMenuProps = {};

const UserMenu = ({ }: userMenuProps) => {
  const route = useRouter();
  const { removeAdminData, adminData } = authStore();
  const axiosPrivate = useAxiosPrivate();
  const axiosPrivateChat = useAxiosPrivateChat();
  const { admin, permissions } = permissionProvider();

  const { mutateAsync: logoutApi } = useMutation(
    async () => {
      return await logout();
    },
    {
      onSuccess: (res) => {
        const message = res?.message;
        removeAdminData();
        route.push("/auth/login");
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


  const LogOutUser = async () => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "You want to log out?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes",
    });

    if (result.isConfirmed) {
      await logoutApi();
    }
  };

  const permissionGranted = [
    "admin_view_profile",
    "admin_change_password",
  ].some((permission: any) => permissions.includes(permission));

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
                <Avatar className="h-8 w-8">
                  {adminData?.image ? (
                    <AvatarImage
                      src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${adminData.image}`}
                      alt="Avatar"
                      className="object-cover w-full h-full rounded-full"
                    />
                  ) : (
                    <div
                      className="flex items-center justify-center h-full w-full rounded-full font-bold text-white"
                      style={{
                        backgroundColor: "#ff4d94",
                        color: "#ccffff",
                      }}
                    >
                      {adminData?.name?.charAt(0)?.toUpperCase() || ''}
                    </div>
                  )}
                </Avatar>

              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">Profile</TooltipContent>
        </Tooltip>
      </TooltipProvider>


      <DropdownMenuContent
        className="w-56 border-0 shadow-100 bg-card"
        align="end"
        forceMount
      >
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-semibold leading-none">{adminData.name}</p>
            <p className="text-xs leading-none ">{adminData.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            className="hover:cursor-pointer focus:bg-primary"
            asChild
          >
            <Link href="/dashboard" className="flex items-center">
              <LayoutGrid className="w-4 h-4 mr-3" />
              Dashboard
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="hover:cursor-pointer focus:bg-primary"
            asChild
          >
            <Link href="/google_authenticator" className="flex items-center">
              <User className="w-4 h-4 mr-3" />
              Authenticator
            </Link>
          </DropdownMenuItem>
          {(admin == 0 || (admin == 1 && permissionGranted)) && (
            <DropdownMenuItem
              className="hover:cursor-pointer focus:bg-primary"
              asChild
            >
              <Link href="/settings" className="flex items-center">
                <User className="w-4 h-4 mr-3" />
                Setting
              </Link>
            </DropdownMenuItem>
          )}
          {/* <DropdownMenuItem
            className="hover:cursor-pointer focus:bg-primary"
            asChild
          >
            <Link href="/account" className="flex items-center">
              <User className="w-4 h-4 mr-3" />
              Setting
            </Link>
          </DropdownMenuItem> */}
        </DropdownMenuGroup>
        <DropdownMenuItem
          className="hover:cursor-pointer focus:bg-primary"
          onClick={LogOutUser}
        >
          <LogOut className="w-4 h-4 mr-3" />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default UserMenu;
