import { Metadata } from "next";
import CompanyList from "../../../../components/common/company/company-form";
import { ContentLayout } from "@/components/layout/contentLayout";


export default function DashboardPage() {
  return (
    <ContentLayout title="Company List">
      <CompanyList />
    </ContentLayout>
  )
}
