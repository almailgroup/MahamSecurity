"use client";

import { useEffect, useState } from "react";
import { useQuery } from "react-query";
import { toast } from "react-toastify";
import { addUpdateCms, listCms } from "@/actions/cmsAction";
import { CONTENT_POLICY_LANGS, type ContentPolicyLang } from "@/constants/contentPolicyLanguages";
import {
    cmsPlainTextLength,
    CMS_DESCRIPTION_MAX,
    draftsFromCms,
    emptyCmsDrafts,
    isCmsRichTextEmpty,
    resolveCmsDescriptions,
    type CmsLanguageDrafts,
} from "./cmsLanguageContent";

interface Options {
    type: number;
    queryKey: string;
    t: (key: string) => string;
    successMessage: string;
}

export function useCmsLanguageSave({ type, queryKey, t, successMessage }: Options) {
    const [language, setLanguage] = useState<ContentPolicyLang>("en");
    const [drafts, setDrafts] = useState<CmsLanguageDrafts>(emptyCmsDrafts);
    const [languageErrors, setLanguageErrors] = useState<Partial<Record<ContentPolicyLang, string>>>({});
    const [btnLoading, setBtnLoading] = useState(false);

    const { data, refetch, isLoading } = useQuery(
        [queryKey, type],
        async () => {
            const response = await listCms(type);
            return response?.data;
        },
        {
            refetchOnWindowFocus: false,
        }
    );

    useEffect(() => {
        if (!data) return;
        setDrafts(draftsFromCms(data));
    }, [data]);

    const setLanguageDraft = (lang: ContentPolicyLang, value: string) => {
        const tooLong = cmsPlainTextLength(value) > CMS_DESCRIPTION_MAX;
        const empty = isCmsRichTextEmpty(value);
        setLanguageErrors((prev) => {
            if (!prev[lang] && !tooLong) return prev;
            const next = { ...prev };
            if (tooLong) next[lang] = t(`cms.description_max_${lang}`);
            else if (!empty) delete next[lang];
            return next;
        });
        setDrafts((prev) => ({ ...prev, [lang]: value }));
    };

    const handleSave = async () => {
        const { descriptions, missing, tooLong } = resolveCmsDescriptions(drafts);
        if (missing.length > 0 || tooLong.length > 0) {
            const errors: Partial<Record<ContentPolicyLang, string>> = {};
            for (const lang of missing) {
                errors[lang] = t(`cms.description_required_${lang}`);
            }
            for (const lang of tooLong) {
                if (!errors[lang]) errors[lang] = t(`cms.description_max_${lang}`);
            }
            setLanguageErrors(errors);
            setLanguage(missing[0] || tooLong[0]);
            return;
        }

        setLanguageErrors({});
        setBtnLoading(true);
        try {
            const response = await addUpdateCms({ type, descriptions });
            if (response?.error || response?.status === 2) {
                const fieldErrors = response?.error?.error;
                const errors: Partial<Record<ContentPolicyLang, string>> = {};
                if (fieldErrors && typeof fieldErrors === "object") {
                    for (const lang of CONTENT_POLICY_LANGS) {
                        const message = fieldErrors[`descriptions.${lang}`];
                        if (typeof message === "string" && message) errors[lang] = message;
                    }
                }
                if (Object.keys(errors).length > 0) {
                    setLanguageErrors(errors);
                    setLanguage((Object.keys(errors)[0] as ContentPolicyLang) || "en");
                    return;
                }
                const message = response?.error?.message || response?.message;
                toast.error(message || t("cms.something_went_wrong"));
                return;
            }
            toast.success(successMessage);
            await refetch();
        } catch {
            toast.error(t("cms.something_went_wrong"));
        } finally {
            setBtnLoading(false);
        }
    };

    return {
        language,
        setLanguage,
        drafts,
        setLanguageDraft,
        languageErrors,
        btnLoading,
        isLoading,
        handleSave,
    };
};
