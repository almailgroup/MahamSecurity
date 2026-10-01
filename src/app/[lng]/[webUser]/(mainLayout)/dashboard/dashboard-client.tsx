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
    // adminData defaults to "" before zustand persist rehydrates — don't hide the dashboard yet
    if (!adminData || typeof adminData !== "object") {
      return;
    }

    const userType = Number(adminData.userType);
    if (!userType) {
      setHideShow(false);
      return;
    }

    if ([UserType.SITE_SUPERVISOR, UserType.ADMIN, UserType.COMPANY].includes(userType)) {
      setHideShow(true);
    } else if (
      (userType === UserType.SUB_ADMIN && permissions.includes("admin_dashboard")) ||
      (userType === UserType.COMPANY_ROLE && permissions.includes("company_dashboard"))
    ) {
      setHideShow(true);
    } else {
      setHideShow(false);
    }
  }, [adminData, permissions]);

  return <>{hideShow ? <DashboardPage t={t} lng={lng} /> : <></>}</>;
}
