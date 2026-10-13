"use client";

import { FormEvent } from "react";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { Loader } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { isRtlLanguage } from "@/i18n/settings";
import type { ContentPolicyLang } from "@/constants/contentPolicyLanguages";
import type { CmsLanguageDrafts } from "./cmsLanguageContent";

interface Props {
    t: (key: string) => string;
    lng: string;
    language: ContentPolicyLang;
    onLanguageChange: (lang: ContentPolicyLang) => void;
    drafts: CmsLanguageDrafts;
    onDraftChange: (lang: ContentPolicyLang, value: string) => void;
    languageErrors: Partial<Record<ContentPolicyLang, string>>;
    btnLoading: boolean;
    canSave: boolean;
    onSubmit: () => void;
}

const LANG_TABS: { value: ContentPolicyLang; labelKey: string; rtl?: boolean }[] = [
    { value: "en", labelKey: "language.english" },
    { value: "ar", labelKey: "language.arabic", rtl: true },
    { value: "hi", labelKey: "language.hindi" },
    { value: "ur", labelKey: "language.urdu", rtl: true },
];

const CmsLanguageEditor = ({
    t,
    lng,
    language,
    onLanguageChange,
    drafts,
    onDraftChange,
    languageErrors,
    btnLoading,
    canSave,
    onSubmit,
}: Props) => {
    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        onSubmit();
    };

    return (
        <Tabs
            value={language}
            className="mb-4"
            dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
            onValueChange={(val) => onLanguageChange(val as ContentPolicyLang)}
        >
            <TabsList className={`w-max gap-3 p-2 ${isRtlLanguage(lng) ? "flex-row-reverse" : ""}`}>
                {LANG_TABS.map((tab) => {
                    const hasError = !!languageErrors[tab.value];
                    return (
                        <TabsTrigger
                            key={tab.value}
                            value={tab.value}
                            className={cn(
                                hasError && language !== tab.value && "border border-red-500 text-red-500",
                                hasError && language === tab.value && "ring-1 ring-red-500"
                            )}
                        >
                            {t(tab.labelKey)}
                            {hasError && <span className="ml-0.5 text-red-500">*</span>}
                        </TabsTrigger>
                    );
                })}
            </TabsList>

            {LANG_TABS.map((tab) => (
                <TabsContent key={tab.value} value={tab.value}>
                    <form onSubmit={handleSubmit}>
                        <CardContent className="!p-0 mt-4" dir={tab.rtl || isRtlLanguage(lng) ? "rtl" : "ltr"}>
                            <ReactQuill
                                className={`[&_.ql-editor]:h-[517px] ${tab.rtl ? "rtl:[&_.ql-editor]:text-right" : ""}`}
                                value={drafts[tab.value]}
                                onChange={(value: string) => onDraftChange(tab.value, value)}
                            />
                            {languageErrors[tab.value] && (
                                <span className="pt-1 text-red-600 text-sm block" dir={isRtlLanguage(lng) ? "rtl" : "ltr"}>
                                    {languageErrors[tab.value]}
                                </span>
                            )}
                        </CardContent>
                        {canSave && (
                            <div className="d-flex align-items-center justify-content-end gap-1 mt-4">
                                <Button type="submit" color="primary" disabled={btnLoading} size="sm" style={{ width: "100%" }}>
                                    {btnLoading ? <Loader /> : t("common.save")}
                                </Button>
                            </div>
                        )}
                    </form>
                </TabsContent>
            ))}
        </Tabs>
    );
};

export default CmsLanguageEditor;
