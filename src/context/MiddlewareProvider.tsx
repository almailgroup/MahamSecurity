"use client";
import { ReactNode, useEffect, useMemo } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import permissionProvider from "./PermissionProvider";
import { routeArray } from "@/helpers/routeConfiguration";
import { assignPermissionList } from "@/actions/roleAction";
import { useQuery } from "react-query";
import { UserType, WebUserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
// import { getRole } from "@/actions/authAction";

const MiddlewareProvider = ({ children }: { children: ReactNode }) => {
  const path = usePathname();
  const route = useRouter();
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const useStore = useAuthStore();
  const { isAuthenticated, adminData } = useStore();
  const { admin, permissions, setPermissions, setAdmin } = permissionProvider();

  const queryKey: [string] = useMemo(() => ["assignPermissionApi"], []);
  const { data: roleData, isFetching } = useQuery(
    queryKey,
    async () => {
      const response = await assignPermissionList();
      if (response?.data && response?.data?.length != 0) {
        setPermissions(response?.data);
      }
      return response?.data;
    },
    {
      enabled:
        !!isAuthenticated &&
        [UserType.SUB_ADMIN, UserType.SUPERVISOR].includes(adminData.userType),
      refetchOnWindowFocus: false,
    }
  );

  const cleanPathname = useMemo(() => {
    const locale = ["en", "de", "fr", "hi"];
    const userTypes = [WebUserType.ADMIN_USER, WebUserType.COMPANY_USER, WebUserType.SITE_USER];
    let newPath = path || "/";
    const matchedLocale = locale.find(
      (lng) => newPath.startsWith(`/${lng}/`) || newPath === `/${lng}`
    );
    if (matchedLocale) {
      newPath = newPath.replace(`/${matchedLocale}`, "") || "/";
    }
    const matchedUser = userTypes.find(
      (user) => newPath.startsWith(`/${user}/`) || newPath === `/${user}`
    );
    if (matchedUser) {
      newPath = newPath.replace(`/${matchedUser}`, "") || "/";
    }
    return newPath;
  }, [path]);

  const handleRoutePermissions = () => {
    if (!path) return;
    const pathSegments = path.split("/");

    if (!pathSegments.includes("auth") && !isAuthenticated) {
      route.push(`./auth/login`);
      return;
    }

    if (pathSegments.includes("auth") && isAuthenticated) {
      console.log("HERER");
      route.push(`/${lng}/${webUser}/dashboard`);
      return;
    }

    const permissionGranted = routeArray.some((routes: any) => {
      if ([UserType.SITES, UserType.COMPANY, UserType.ADMIN].includes(adminData?.userType)) {
        return routes?.routeName === cleanPathname && routes?.userType.includes(adminData?.userType)
      } else {
        if(routes?.permissionName?.length != 0){
          return routes?.routeName === cleanPathname && routes?.permissionName.some((permission: string) => permissions.includes(permission)) && routes?.userType.includes(adminData?.userType)
        }else{
          return true
        }
      }
    }
    );

    if (isAuthenticated) {
      if (cleanPathname == "/google_authenticator") {
        return;
      } else if (permissionGranted || cleanPathname == `/dashboard`) {
        return;
      } else {
        route.push(`/${lng}/${webUser}/permission_denied`);
        return;
      }
    }
  };
  useEffect(() => {
    handleRoutePermissions();
  }, [isAuthenticated, path, route, adminData, permissions, webUser]);

  return <>{children}</>;
};

export default MiddlewareProvider;
