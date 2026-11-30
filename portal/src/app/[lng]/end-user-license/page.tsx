"use client";

import { listPublicCms } from "@/actions/cmsAction";
import Loading from "@/components/common/loader";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import { useQuery } from "react-query";
import { isRtlLanguage } from "@/i18n/settings";

const EndUserLicense = () => {
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng, "validations");

  const { data: privacyPolicyData, isFetching: isLoadingCmsData } = useQuery(
    useMemo(() => ["public-cms", 3, lng], [lng]),
    async () => {
      const response = await listPublicCms(3, lng);
      console.log({ response });
      return response?.data;
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
    }
  );

  useEffect(() => {
    const preferredLang = document.cookie
      .split("; ")
      // .find(row => row.startsWith('preferred_language='))
      .find((row) => row.startsWith(`${webUser}-i18next=`))
      ?.split("=")[1];

    const lang: any = lng || preferredLang;
    document.documentElement.setAttribute("dir", isRtlLanguage(lang) ? "rtl" : "ltr");
    document.documentElement.setAttribute("lang", lang);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="lg:container mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="mx-auto lg:bg-white lg:rounded-2xl lg:shadow-xl p-4 md:p-10">
          <h1 className="text-3xl md:text-4xl font-bold mb-8 bg-primary bg-clip-text text-transparent border-b pb-4">{t("cms.end_user_license")}</h1>
          {isLoadingCmsData ? (
            <Loading />
          ) : (
            <div
              className="prose prose-lg max-w-none text-gray-700 break-words 
                              [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:text-gray-900 [&_h1]:mb-6 [&_h1]:mt-8 [&_h1]:border-b [&_h1]:border-gray-200 [&_h1]:pb-3
                              [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-gray-900 [&_h2]:mb-4 [&_h2]:mt-6 [&_h2]:border-b [&_h2]:border-gray-100 [&_h2]:pb-2
                              [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-gray-900 [&_h3]:mb-3 [&_h3]:mt-5
                              [&_h4]:text-lg [&_h4]:font-semibold [&_h4]:text-gray-900 [&_h4]:mb-3 [&_h4]:mt-4
                              [&_h5]:text-base [&_h5]:font-semibold [&_h5]:text-gray-900 [&_h5]:mb-2 [&_h5]:mt-3
                              [&_h6]:text-sm [&_h6]:font-semibold [&_h6]:text-gray-900 [&_h6]:mb-2 [&_h6]:mt-3
                              [&_p]:leading-relaxed [&_p]:mb-4 [&_p]:text-gray-700 [&_p]:text-base
                              [&_a]:text-blue-600 [&_a:hover]:text-blue-800 [&_a]:underline [&_a:hover]:no-underline [&_a]:transition-colors
                              [&_strong]:text-gray-900 [&_strong]:font-semibold
                              [&_em]:text-gray-800 [&_em]:italic
                              [&_ul]:list-disc [&_ul]:ps-8 [&_ul]:mb-4 [&_ul]:space-y-2
                              [&_ol]:list-decimal [&_ol]:ps-8 [&_ol]:mb-4 [&_ol]:space-y-2
                              [&_li]:text-gray-700 [&_li]:leading-relaxed [&_li]:pl-2
                              [&_blockquote]:border-l-4 [&_blockquote]:border-blue-400 [&_blockquote]:pl-4 [&_blockquote]:py-2 [&_blockquote]:bg-blue-50 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_blockquote]:my-4
                              [&_code]:bg-gray-100 [&_code]:px-2 [&_code]:py-1 [&_code]:rounded [&_code]:text-sm [&_code]:font-mono [&_code]:text-gray-800
                              [&_pre]:bg-gray-900 [&_pre]:text-gray-100 [&_pre]:p-4 [&_pre]:rounded-lg [&_pre]:overflow-x-auto [&_pre]:my-4
                              [&_table]:w-full [&_table]:border-collapse [&_table]:border [&_table]:border-gray-300 [&_table]:my-4
                              [&_th]:border [&_th]:border-gray-300 [&_th]:bg-gray-100 [&_th]:px-4 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-gray-900
                              [&_td]:border [&_td]:border-gray-300 [&_td]:px-4 [&_td]:py-2 [&_td]:text-gray-700
                              [&_hr]:border-gray-300 [&_hr]:my-6
                              [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg [&_img]:shadow-sm [&_img]:my-4
                              [&_mark]:bg-yellow-200 [&_mark]:px-1 [&_mark]:rounded [&_mark]:text-gray-800
                              [&_small]:text-sm [&_small]:text-gray-500
                              [&_sub]:text-xs [&_sub]:text-gray-500
                              [&_sup]:text-xs [&_sup]:text-gray-500
                              [&_del]:line-through [&_del]:text-gray-500
                              [&_ins]:underline [&_ins]:text-green-600
                              [&_kbd]:bg-gray-200 [&_kbd]:border [&_kbd]:border-gray-400 [&_kbd]:px-2 [&_kbd]:py-1 [&_kbd]:rounded [&_kbd]:text-sm [&_kbd]:font-mono
                              [&_samp]:bg-gray-100 [&_samp]:px-2 [&_samp]:py-1 [&_samp]:rounded [&_samp]:text-sm [&_samp]:font-mono [&_samp]:text-gray-800
                              [&_var]:italic [&_var]:text-purple-600
                              [&_abbr]:border-b [&_abbr]:border-dotted [&_abbr]:border-gray-400 [&_abbr]:cursor-help
                              [&_acronym]:border-b [&_acronym]:border-dotted [&_acronym]:border-gray-400 [&_acronym]:cursor-help
                              [&_address]:italic [&_address]:text-gray-600 [&_address]:mb-4
                              [&_cite]:italic [&_cite]:text-gray-600
                              [&_q]:italic [&_q]:text-gray-600
                              [&_dfn]:italic [&_dfn]:text-gray-800
                              [&_time]:text-gray-600
                              [&_data]:text-gray-600
                              [&_meter]:w-full [&_meter]:h-2 [&_meter]:bg-gray-200 [&_meter]:rounded-full
                              [&_progress]:w-full [&_progress]:h-2 [&_progress]:bg-gray-200 [&_progress]:rounded-full
                              [&_details]:mb-4 [&_details]:border [&_details]:border-gray-300 [&_details]:rounded-lg
                              [&_summary]:cursor-pointer [&_summary]:p-3 [&_summary]:bg-gray-50 [&_summary]:font-semibold [&_summary]:hover:bg-gray-100 [&_summary]:transition-colors
                              [&_dialog]:backdrop:bg-black [&_dialog]:backdrop:bg-opacity-50
                              [&_menu]:list-none [&_menu]:p-0 [&_menu]:m-0
                              [&_menuitem]:block [&_menuitem]:p-2 [&_menuitem]:hover:bg-gray-100 [&_menuitem]:cursor-pointer
                              [&_fieldset]:border [&_fieldset]:border-gray-300 [&_fieldset]:rounded-lg [&_fieldset]:p-4 [&_fieldset]:mb-4
                              [&_legend]:font-semibold [&_legend]:text-gray-900 [&_legend]:px-2 [&_legend]:py-1
                              [&_output]:font-mono [&_output]:bg-gray-100 [&_output]:px-2 [&_output]:py-1 [&_output]:rounded [&_output]:text-gray-800
                              [&_ruby]:text-gray-700
                              [&_rt]:text-xs [&_rt]:text-gray-500
                              [&_rp]:text-xs [&_rp]:text-gray-500
                              [&_bdi]:text-gray-700
                              [&_bdo]:text-gray-700
                              [&_span]:text-gray-700
                              [&_div]:text-gray-700
                              [&_section]:text-gray-700
                              [&_article]:text-gray-700
                              [&_aside]:text-gray-700
                              [&_nav]:text-gray-700
                              [&_header]:text-gray-700
                              [&_footer]:text-gray-700
                              [&_main]:text-gray-700
                              [&_figure]:text-gray-700 [&_figure]:mb-4
                              [&_figcaption]:text-sm [&_figcaption]:text-gray-500 [&_figcaption]:italic [&_figcaption]:text-center [&_figcaption]:mt-2
                              transition-colors"
              dangerouslySetInnerHTML={{
                __html: privacyPolicyData?.description || "",
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default EndUserLicense;
