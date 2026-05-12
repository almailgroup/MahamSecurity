"use client";

import ComplainList from "@/components/common/complain/ComplainList";
import { ContentLayout } from "@/components/layout/contentLayout";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { ComplainType } from "@/actions/complainTypes";

export default function GuardComplainPage() {
   const params = useParams() as { lng: string };
   const { lng } = params;
   const { t } = useTranslation(lng, "validations");

   return (
      <ContentLayout title={t("complain.guard_complain_list")}>
         <ComplainList t={t} lng={lng} complainType={ComplainType.GUARD} />
      </ContentLayout>
   );
}
