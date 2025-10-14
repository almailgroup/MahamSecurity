"use client";
import React, { useEffect, useState } from "react";
import permissionProvider from "@/context/PermissionProvider";
import DashboardPage from "@/components/pages/dashboard/dashboard-form";
import { useParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";

export default function DashboardClient() {
  const { permissions } = permissionProvider();
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const [hideShow, setHideShow] = useState(true);
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations");

  useEffect(() => {
    if ([UserType.SITES, UserType.ADMIN, UserType.COMPANY].includes(adminData.userType)) {
      setHideShow(true);
    } else if (
      ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_dashboard")) ||
      ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("company_dashboard"))
    ) {
      setHideShow(true);
    } else {
      setHideShow(false);
    }
  }, [adminData, permissions]);

  return <>{hideShow ? <DashboardPage t={t} lng={lng} /> : <></>}</>;
}
