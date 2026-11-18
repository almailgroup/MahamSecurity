"use client";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import permissionProvider from "./PermissionProvider";
import { routeArray } from "@/helpers/routeConfiguration";
import { assignPermissionList } from "@/actions/roleAction";
import { useQuery } from "react-query";
import { UserType, WebUserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { languages } from "@/i18n/settings";

const MiddlewareProvider = ({ children }: { children: ReactNode }) => {
   const path = usePathname();
   const route = useRouter();
   const params = useParams() as { lng: string; webUser: string };
   const { lng, webUser } = params;
   const useStore = useAuthStore();
   const { isAuthenticated, adminData } = useStore();
   const { permissions, setPermissions } = permissionProvider();
   const [permissionReady, setPermissionReady] = useState(false);

   const userType = Number(adminData?.userType);
   const needsPermissionFetch = Boolean(
      isAuthenticated && [UserType.SUB_ADMIN, UserType.COMPANY_ROLE].includes(userType)
   );

   const queryKey: [string] = useMemo(() => ["assignPermissionApi"], []);
   useQuery(
      queryKey,
      async () => {
         const response = await assignPermissionList();
         if (response?.data && response?.data?.length != 0) {
            setPermissions(response?.data);
         }
         return response?.data;
      },
      {
         enabled: needsPermissionFetch,
         refetchOnWindowFocus: false,
         onSuccess: () => setPermissionReady(true),
      }
   );

   useEffect(() => {
      if (!isAuthenticated) {
         setPermissionReady(false);
         return;
      }
      if (!needsPermissionFetch) {
         setPermissionReady(true);
      }
   }, [isAuthenticated, needsPermissionFetch]);

   const cleanPathname = useMemo(() => {
      const locale = languages;
      const userTypes = [WebUserType.ADMIN_USER, WebUserType.COMPANY_USER, WebUserType.SITE_USER];
      let newPath = path || "/";
      const matchedLocale = locale.find((lng) => newPath.startsWith(`/${lng}/`) || newPath === `/${lng}`);
      if (matchedLocale) {
         newPath = newPath.replace(`/${matchedLocale}`, "") || "/";
      }
      const matchedUser = userTypes.find((user) => newPath.startsWith(`/${user}/`) || newPath === `/${user}`);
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
         route.push(`/${lng}/${webUser}/dashboard`);
         return;
      }
      const currentUserType = Number(adminData?.userType);
      const permissionGranted = routeArray.some((routeItem: any) => {
         const isMatchingRoute = routeItem?.routeName === cleanPathname;
         if (!isMatchingRoute) {
            return false;
         }
         const isAdminUser = [
            UserType.SITE_MANAGEMENT,
            UserType.SITE_SUPERVISOR,
            UserType.COMPANY,
            UserType.ADMIN,
         ].includes(currentUserType);
         if (isAdminUser) {
            return routeItem?.userType.includes(currentUserType);
         }
         if (routeItem?.permissionName?.length) {
            if ([UserType.SUB_ADMIN].includes(currentUserType)) {
               const adminPermissions =
                  routeItem?.permissionName?.find((item: any) => item.hasOwnProperty("admin"))?.admin || [];
               if (adminPermissions?.length) {
                  if (routeItem?.differentMatch) {
                     return (
                        adminPermissions?.some((pem: string) => permissions.includes(pem)) &&
                        routeItem?.userType.includes(currentUserType)
                     );
                  } else {
                     return (
                        adminPermissions?.every((pem: string) => permissions.includes(pem)) &&
                        routeItem?.userType.includes(currentUserType)
                     );
                  }
               }
               return routeItem?.userType.includes(currentUserType);
            }
            if ([UserType.COMPANY_ROLE].includes(currentUserType)) {
               const companyPermissions =
                  routeItem?.permissionName?.find((item: any) => item.hasOwnProperty("company"))?.company || [];
               if (companyPermissions?.length) {
                  if (routeItem?.differentMatch) {
                     return (
                        companyPermissions?.some((pem: string) => permissions.includes(pem)) &&
                        routeItem?.userType.includes(currentUserType)
                     );
                  } else {
                     return (
                        companyPermissions?.every((pem: string) => permissions.includes(pem)) &&
                        routeItem?.userType.includes(currentUserType)
                     );
                  }
               }
               return routeItem?.userType.includes(currentUserType);
            }
            return false;
         } else {
            return routeItem?.userType?.includes(currentUserType) ?? true;
         }
      });

      const openedGuardFromAttendance =
         cleanPathname === "/guard/view" &&
         currentUserType === UserType.COMPANY_ROLE &&
         permissions.includes("attendance_list") &&
         typeof window !== "undefined" &&
         new URLSearchParams(window.location.search).get("isPermission") === "true";

      if (isAuthenticated) {
         if (cleanPathname == "/google_authenticator") {
            return;
         } else if (
            permissionGranted ||
            openedGuardFromAttendance ||
            cleanPathname == `/dashboard` ||
            cleanPathname == `/permission_denied`
         ) {
            return;
         } else {
            route.push(`/${lng}/${webUser}/permission_denied`);
            return;
         }
      }
   };
   useEffect(() => {
      if (isAuthenticated && permissionReady) {
         handleRoutePermissions();
      }
   }, [isAuthenticated, path, route, permissionReady, adminData, permissions, webUser]);

   return <>{children}</>;
};

export default MiddlewareProvider;
