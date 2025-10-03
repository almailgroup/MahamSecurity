'use client';

import { listPublicCms } from "@/actions/cmsAction";
import Loading from "@/components/common/loader";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { useQuery } from "react-query";

const TermsCondition = () => {
  const params = useParams() as { lng: string; webUser: string };
  const { lng } = params;
  const { t } = useTranslation(lng, "validations")

  const {
    data: privacyPolicyData,
    isFetching: isLoadingCmsData,
  } = useQuery(
    useMemo(() => ["public-cms", 1, lng], [lng]),
    async () => {
      const response = await listPublicCms(1, lng);
      console.log({ response });
      return response?.data;
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
    }
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="lg:container mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="md:max-w-5xl max-w-full mx-auto lg:bg-white lg:rounded-2xl lg:shadow-xl p-4 md:p-10">
          <h1 className="text-3xl md:text-4xl font-bold mb-8 text-center bg-primary bg-clip-text text-transparent">
            {t("cms.privacy_policy")}
          </h1>
          {isLoadingCmsData ?
            <Loading />
            :
            <div
              className="prose prose-lg max-w-none text-gray-700 break-words 
                              [&_a]:text-blue-600 [&_a:hover]:text-blue-800 
                              [&_strong]:text-gray-900 
                              [&_p]:leading-relaxed
                              [&_ul]:list-disc
                              [&_li]:text-gray-700
                              transition-colors"
              dangerouslySetInnerHTML={{
                __html: privacyPolicyData?.description || "",
              }}
            />
          }
        </div>
      </div>
    </div>
  )
}

export default TermsCondition