"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import ComplainList from "@/components/common/complain/ComplainList";
import { ContentLayout } from "@/components/layout/contentLayout";
import Loading from "@/components/common/loader";

export default function ComplainIndexPage() {
   const router = useRouter();
   const params = useParams() as { lng: string; webUser: string };
   const { lng, webUser } = params;
   const { t } = useTranslation(lng, "validations");
   const useStore = useAuthStore();
   const { adminData } = useStore();

   useEffect(() => {
      if (adminData == null) return;
      if (adminData.userType !== UserType.SITES) {
         router.replace(`/${lng}/${webUser}/complain/site`);
      }
   }, [adminData, router, lng, webUser]);

   if (adminData == null) {
      return (
         <ContentLayout title={t("complain.complain_list")}>
            <Loading />
         </ContentLayout>
      );
   }

   if (adminData.userType !== UserType.SITES) {
      return null;
   }

   return (
      <ContentLayout title={t("complain.complain_list")}>
         <ComplainList t={t} lng={lng} />
      </ContentLayout>
   );
}
