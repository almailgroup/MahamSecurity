"use client";
import Loading from "../../loader";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import CmsLanguageEditor from "../CmsLanguageEditor";
import { useCmsLanguageSave } from "../useCmsLanguageSave";

interface Props {
    t: (key: string) => string;
    title: string;
    lng: string;
}

const TermsAndConditionContainer = ({ t, lng }: Props) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const { language, setLanguage, drafts, setLanguageDraft, languageErrors, btnLoading, isLoading, handleSave } =
        useCmsLanguageSave({
            type: 2,
            queryKey: "get-terms-condition",
            t,
            successMessage: t("cms.terms_condition_updated_successfully"),
        });

    const canSave =
        [UserType.COMPANY, UserType.ADMIN].includes(adminData?.userType) ||
        ([UserType.SUB_ADMIN].includes(adminData?.userType) && permissions.includes("admin_cms_update")) ||
        ([UserType.COMPANY_ROLE].includes(adminData?.userType) && permissions.includes("company_cms_update"));

    if (isLoading) {
        return <Loading />;
    }

    return (
        <CmsLanguageEditor
            t={t}
            lng={lng}
            language={language}
            onLanguageChange={setLanguage}
            drafts={drafts}
            onDraftChange={setLanguageDraft}
            languageErrors={languageErrors}
            btnLoading={btnLoading}
            canSave={canSave}
            onSubmit={handleSave}
        />
    );
};

export default TermsAndConditionContainer;
