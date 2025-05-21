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
import { authStore } from "@/context/AuthProvider";
import { useRouter } from "next/navigation";

import { useEffect } from "react";

export default function GuardTypePage() {
  const { adminData } = authStore();
  const router = useRouter();

 if (adminData?.userType !== 3 && adminData?.userType !== 4) {
        router.replace("/dashboard");
    }


  return (
    <ContentLayout title="Guard Type List">
      <GuardTypeList />
    </ContentLayout>
  );
}
