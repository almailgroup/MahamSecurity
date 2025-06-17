"use client";
import { ReactNode, useEffect, useMemo, useContext } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authStore } from "./AuthProvider";
import permissionProvider from "./PermissionProvider";
import { routeArray } from "@/helpers/routeConfiguration";
import { useTranslation } from "react-i18next";
import { UserType } from "@/actions/clientCommon";
// import { getRole } from "@/actions/authAction";

const MiddlewareProvider = ({ children }: { children: ReactNode }) => {
  const path = usePathname();
  const route = useRouter();
  const { i18n } = useTranslation();
  const lang = i18n.language || "en";

  const { isAuthenticated, adminData } = authStore();
  const { admin, permissions, setPermissions, setAdmin } = permissionProvider();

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

  const cleanPathname = useMemo(() => {
    const locale = ["en", "de", "fr", "hi"];
    const matchedLocale = locale.find((lng) =>
      path?.startsWith(`/${lng}/`) || path === `/${lng}`
    );
    return matchedLocale ? path?.replace(`/${matchedLocale}`, "") || "/" : path;
  }, [path]);

  const handleRoutePermissions = () => {
    if (!path) return;
    const pathSegments = path.split('/');

    if (!pathSegments.includes('auth') && !isAuthenticated) {
      route.push(`/${lang}/auth/login`);
      return;
    }

    if (pathSegments.includes('auth') && isAuthenticated) {
      route.push(`/${lang}/dashboard`);
      return;
    }

    const permissionGranted = routeArray.some((routes: any) =>
      routes?.routeName === cleanPathname && routes?.userType.includes(adminData?.userType)
      // routes?.routeName === cleanPathname && routes?.permissionName.some((permission: string) => permissions.includes(permission)) && routes?.userType.includes(adminData?.userType)
    );

    if (isAuthenticated) {
      if (cleanPathname == "/google_authenticator") {
        return;
      } else if (permissionGranted || cleanPathname == `/dashboard`) {
        return;
      } else {
        route.push("/permission_denied");
        return;
      }
    }
  };
  useEffect(() => {
    handleRoutePermissions();
  }, [isAuthenticated, path, route, adminData, permissions, lang]);

  return <>{children}</>;
};

export default MiddlewareProvider;
