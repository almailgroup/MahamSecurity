"use client";
import { Card, CardHeader } from "@/components/ui/card";
import Loading from "../../loader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EndUserLicenseContainer from "../../cms/EndUserLicense";
import TermsAndConditionContainer from "../../cms/TermsCondition";
import permissionProvider from "@/context/PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import CmsLanguageEditor from "../CmsLanguageEditor";
import { useCmsLanguageSave } from "../useCmsLanguageSave";

interface Props {
    t: (key: string) => string;
    lng: string;
}

const PrivacyPolicyContainer = ({ t, lng }: Props) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const { language, setLanguage, drafts, setLanguageDraft, languageErrors, btnLoading, isLoading, handleSave } =
        useCmsLanguageSave({
            type: 1,
            queryKey: "get-privacy-policy",
            t,
            successMessage: t("cms.privacy_policy_updated_successfully"),
        });

    const canSave =
        [UserType.COMPANY, UserType.ADMIN].includes(adminData?.userType) ||
        ([UserType.SUB_ADMIN].includes(adminData?.userType) && permissions.includes("admin_cms_update")) ||
        ([UserType.COMPANY_ROLE].includes(adminData?.userType) && permissions.includes("company_cms_update"));

    return (
        <Card className="">
            <Tabs defaultValue="privacy-policy" className="">
                <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4 py-2 xl:py-4 rtl:justify-end">
                    <TabsList className="h-[unset] flex w-max gap-3 p-2 rtl:flex-row-reverse">
                        <TabsTrigger value="privacy-policy" className="dark:data-[state=active]:bg-primary">
                            <span className="me-2">{t("cms.privacy_policy")}</span>
                        </TabsTrigger>
                        <TabsTrigger value="terms-condition" className="dark:data-[state=active]:bg-primary">
                            <span className="me-2">{t("cms.terms_condition")}</span>
                        </TabsTrigger>
                        <TabsTrigger value="end-user-license" className="dark:data-[state=active]:bg-primary">
                            <span className="me-2">{t("cms.end_user_license")}</span>
                        </TabsTrigger>
                    </TabsList>
                </CardHeader>
                <div className="tabs p-4 xl:p-6 pt-2 xl:pt-2">
                    <TabsContent value="privacy-policy">
                        {isLoading ? (
                            <Loading />
                        ) : (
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
                        )}
                    </TabsContent>
                    <TabsContent value="terms-condition">
                        <TermsAndConditionContainer t={t} lng={lng} />
                    </TabsContent>
                    <TabsContent value="end-user-license">
                        <EndUserLicenseContainer t={t} lng={lng} />
                    </TabsContent>
                </div>
            </Tabs>
        </Card>
    );
};

export default PrivacyPolicyContainer;
