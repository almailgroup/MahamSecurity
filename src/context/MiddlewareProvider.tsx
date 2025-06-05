"use client";
import { ReactNode, useEffect, useMemo, useContext } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authStore } from "./AuthProvider";
import { useQuery } from "react-query";
import permissionProvider from "./PermissionProvider";
import { routeArray } from "@/helpers/routeConfiguration";
// import { getRole } from "@/actions/authAction";
import { SocketContext } from "./SocketProvider";
import { AdminBasePath } from "@/Constant"

const MiddlewareProvider = ({ children }: { children: ReactNode }) => {
  const path = usePathname();
  const route = useRouter();

  const { isAuthenticated } = authStore();
  const { admin, permissions, setPermissions, setAdmin } = permissionProvider();
  const { chatClient, connected, addSupportChatId, supportTicketId } = useContext(SocketContext);

  // const queryKey: [string] = useMemo(() => ["roleDataApi"], []);
  // const { data: roleData, isFetching } = useQuery(
  //   queryKey,
  //   async () => {
  //     const response = await getRole();
  //     if (response?.data) {
  //       const permission =
  //         response.data.allPermission?.permissions?.length > 0
  //           ? response.data.allPermission.permissions.map(
  //             (permission: any) => permission.permissionName
  //           )
  //           : [];

  //       setPermissions(permission);
  //       setAdmin(response.data.hasSubAdmin, true);
  //     }
  //     return response?.data;
  //   },
  //   {
  //     enabled: !!isAuthenticated,
  //     refetchOnWindowFocus: false,
  //   }
  // );

  useEffect(() => {
    if (connected && supportTicketId && path != "/support") {
      chatClient.emit("leaveSupportChat", { supportId: supportTicketId });
      addSupportChatId("")
      return () => {
        chatClient.off(`leaveSupportChat`, { supportId: supportTicketId });
      };
    }
  }, [path])

  const handleRoutePermissions = () => {
    if (!path) return;
    
    if (path.split("/")[1] !== "auth" && !isAuthenticated) {
      route.push(`${AdminBasePath}/auth/login`);
      return;
    }
    if (path.split("/")[1] === "auth" && isAuthenticated) {
      route.push(`/dashboard`);
      return;
    }
    const permissionGranted = routeArray.some(
      (routes: any) =>
        routes?.routeName === path &&
        routes?.permissionName.some((permission: string) =>
          permissions.includes(permission)
        )
    );
    if (isAuthenticated) {
      if (admin == 0) {
        return;
      } else {
        if (path == "/google_authenticator") {
          return;
        } else if (permissionGranted || path == "/dashboard") {
          return;
        } else {
          route.push("/permission_denied");
          return;
        }
      }
    }
  };
  useEffect(() => {
    handleRoutePermissions();
  }, [isAuthenticated, path, route, admin, permissions]);

  return <>{children}</>;
};

export default MiddlewareProvider;
