"use client";
import React, { useEffect, useState } from "react";
import permissionProvider from "@/context/PermissionProvider";
import DashboardPage from "@/components/pages/dashboard/dashboard-form";
import { useParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";

export default function DashboardClient() {
  const { permissions } = permissionProvider();
  const [hideShow, setHideShow] = useState(true);
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")

  console.log(permissions);

  // useEffect(() => {
  //   if (admin == 1 && !permissions.includes("dashboard_view")) {
  //     setHideShow(false);
  //   }
  // }, [admin, permissions]);

  return <>{hideShow ? <DashboardPage t={t} /> : null}</>;
}
