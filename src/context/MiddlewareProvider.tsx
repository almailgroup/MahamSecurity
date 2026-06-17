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
      isAuthenticated && [UserType.SUB_ADMIN, UserType.SUPERVISOR].includes(userType)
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
      const permissionGranted = routeArray.some((route: any) => {
         const isMatchingRoute = route?.routeName === cleanPathname;
         if (!isMatchingRoute) {
            return false;
         }
         const isAdminUser = [UserType.SITES, UserType.COMPANY, UserType.ADMIN].includes(adminData?.userType);
         if (isAdminUser) {
            return route?.userType.includes(adminData?.userType);
         }
         if (route?.permissionName?.length) {
            if ([UserType.SUB_ADMIN].includes(adminData?.userType)) {
               const adminPermissions =
                  route?.permissionName?.find((item: any) => item.hasOwnProperty("admin"))?.admin || [];
               if (adminPermissions?.length) {
                  if (route?.differentMatch) {
                     return (
                        adminPermissions?.some((pem: string) => permissions.includes(pem)) &&
                        route?.userType.includes(adminData?.userType)
                     );
                  } else {
                     return (
                        adminPermissions?.every((pem: string) => permissions.includes(pem)) &&
                        route?.userType.includes(adminData?.userType)
                     );
                  }
               }
            }
            if ([UserType.SUPERVISOR].includes(adminData?.userType)) {
               const companyPermissions =
                  route?.permissionName?.find((item: any) => item.hasOwnProperty("company"))?.company || [];
               if (companyPermissions?.length) {
                  if (route?.differentMatch) {
                     return (
                        companyPermissions?.some((pem: string) => permissions.includes(pem)) &&
                        route?.userType.includes(adminData?.userType)
                     );
                  } else {
                     return (
                        companyPermissions?.every((pem: string) => permissions.includes(pem)) &&
                        route?.userType.includes(adminData?.userType)
                     );
                  }
               }
            }
         } else {
            return true;
         }
      });

      if (isAuthenticated) {
         if (cleanPathname == "/google_authenticator") {
            return;
         } else if (permissionGranted || cleanPathname == `/dashboard` || cleanPathname == `/permission_denied`) {
            return;
         } else {
            route.push(`/${lng}/${webUser}/permission_denied`);
            return;
         }
      }
   };
   useEffect(() => {
      if (isAuthenticated && permissionReady) {
         if (
            !adminData?.userType &&
            cleanPathname !== `/dashboard` &&
            cleanPathname !== `/permission_denied` &&
            !path?.includes("/auth")
         ) {
            return;
         }
         handleRoutePermissions();
      }
   }, [isAuthenticated, path, route, permissionReady, adminData, permissions, webUser]);

   return <>{children}</>;
};

export default MiddlewareProvider;
