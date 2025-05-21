"use client";

import { Metadata } from "next";
import CompanyList from "../../../../components/common/company/company-form";
import { ContentLayout } from "@/components/layout/contentLayout";
import { authStore } from "@/context/AuthProvider";
import { useRouter } from "next/navigation";

export default function DashboardPage() {

    const { adminData } = authStore();
    const router = useRouter();
  
    if (adminData?.userType !== 1 && adminData?.userType !== 2) {
      router.replace("/dashboard");
    }
  return (
    <ContentLayout title="Company List">
      <CompanyList />
    </ContentLayout>
  )
}
