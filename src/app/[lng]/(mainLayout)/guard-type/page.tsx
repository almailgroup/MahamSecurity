// import { Metadata } from "next";
// import GuardTypeList from "@/components/common/guard-type/GuardTypeList";
// import { ContentLayout } from "@/components/layout/contentLayout";


// export default function DashboardPage() {
//   return (
//     <ContentLayout title="Gaurd Type List">
//       <GuardTypeList/>
//     </ContentLayout>
//   )
// }

'use client';
import { Metadata } from "next";
import GuardTypeList from "@/components/common/guard-type/GuardTypeList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client"
import { useParams, useRouter } from "next/navigation"

export default function GuardTypePage() {
  const { lng } = useParams()
  const { t } = useTranslation(lng, "validations")

  return (
    <ContentLayout title={t("guard_type_module.guard_type_list")}>
      <GuardTypeList t={t} />
    </ContentLayout>
  );
}
