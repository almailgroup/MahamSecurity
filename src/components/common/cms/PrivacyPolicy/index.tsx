"use client";
import { Form, FormikProvider, useFormik } from "formik";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "react-query";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { toast } from "react-toastify";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cmsContentValidationSchema } from "@/validation/validations";
import Loading from "../../loader";
import { Loader } from "lucide-react";
import { listCms, addUpdateCms } from "@/actions/cmsAction";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EndUserLicenseContainer from "../../cms/EndUserLicense";
import TermsAndConditionContainer from "../../cms/TermsCondition";
import permissionProvider from "@/context/PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import { isRtlLanguage } from "@/i18n/settings";
import type { ContentPolicyLang } from "@/constants/contentPolicyLanguages";

interface Props {
    t: (key: string) => string;
    lng: string;
}

const PrivacyPolicyContainer = ({ t, lng }: Props) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const [language, setLanguage] = useState<ContentPolicyLang>("en");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    const {
        data: privacyPolicyData,
        refetch,
        isFetching: isLoadingTermAndCondition,
    } = useQuery(
        useMemo(() => ["get-privacy-policy", 1, language], [language]),
        async () => {
            const response = await listCms(1, language);
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const { mutateAsync: updatePrivacyPolicy } = useMutation(
        async (data: any) => {
            return await addUpdateCms({ ...data, type: 1, lang: language });
        },
        {
            onSuccess: (res) => {
                setBtnLoading(false);
                refetch();
                toast.success(t("cms.privacy_policy_updated_successfully"));
            },
            onError: (error: any) => {
                setBtnLoading(false);
                const errorMessage = error?.data?.data.message;
                if (errorMessage) {
                    toast.error(errorMessage);
                } else {
                    toast.error(t("cms.something_went_wrong"));
                }
            },
        }
    );

    const formik = useFormik({
        initialValues: {
            id: privacyPolicyData?._id || "",
            description: privacyPolicyData?.description || "",
            type: 1,
        },
        enableReinitialize: true,
        validate: async (values) => {
            try {
                cmsContentValidationSchema(t).parse(values);
                return {};
            } catch (error: any) {
                return error.errors.reduce((acc: any, curr: any) => {
                    acc[curr.path[0]] = curr.message;
                    return acc;
                }, {});
            }
        },
        onSubmit: async (values) => {
            setBtnLoading(true);
            await updatePrivacyPolicy(values);
        },
    });

    const { handleSubmit, setFieldValue, touched, errors, values } = formik;

    return (
        <>
            <Card className="">
                <Tabs defaultValue="privacy-policy" className="">
                    <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4 py-2 xl:py-4 rtl:justify-end">
                        {/* <CardTitle>{title}</CardTitle> */}
                        {/* {([UserType.COMPANY].includes(adminData.userType) ||
                                ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("cms_list"))) && ( */}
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
                        {/* )} */}
                    </CardHeader>
                    <div className="tabs p-4 xl:p-6 pt-2 xl:pt-2">
                        {isLoadingTermAndCondition ? (
                            <Loading />
                        ) : (
                            <TabsContent value="privacy-policy">
                                {/* Nested Tabs for Language */}
                                <Tabs
                                    value={language} // controlled
                                    className="mb-4"
                                    dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
                                    onValueChange={(val) => {
                                        const newLang = val as ContentPolicyLang;
                                        setLanguage(newLang);

                                        // Update Formik field when language changes
                                        if (privacyPolicyData) {
                                            setFieldValue("description", privacyPolicyData[newLang]?.description || "");
                                        }
                                    }}
                                >
                                    <TabsList className={`w-max gap-3 p-2 ${isRtlLanguage(lng) ? "flex-row-reverse" : ""}`}>
                                        <TabsTrigger value="en">{t("language.english")}</TabsTrigger>
                                        <TabsTrigger value="ar">{t("language.arabic")}</TabsTrigger>
                                        <TabsTrigger value="hi">{t("language.hindi")}</TabsTrigger>
                                        <TabsTrigger value="ur">{t("language.urdu")}</TabsTrigger>
                                    </TabsList>

                                    <TabsContent value="en">
                                        <FormikProvider value={formik}>
                                            <Form onSubmit={handleSubmit}>
                                                <CardContent className="!p-0 mt-4" dir={isRtlLanguage(lng) ? "rtl" : "ltr"}>
                                                    <ReactQuill
                                                        className="[&_.ql-editor]:h-[517px]"
                                                        value={values.description}
                                                        onChange={(value: any) => setFieldValue("description", value)}
                                                    />
                                                    {touched.description && typeof errors?.description === "string" && (
                                                        <span
                                                            className="text-danger"
                                                            dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
                                                            style={{
                                                                display: "block",
                                                                textAlign: isRtlLanguage(lng) ? "right" : "left",
                                                                fontSize: "14px",
                                                                color: "red",
                                                            }}
                                                        >
                                                            {errors.description}
                                                        </span>
                                                    )}
                                                </CardContent>
                                                <div className="d-flex align-items-center justify-content-end gap-1 mt-4">
                                                    {([UserType.COMPANY, UserType.ADMIN].includes(adminData.userType) ||
                                                        ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                                            permissions.includes("admin_cms_update")) ||
                                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                                            permissions.includes("company_cms_update"))) && (
                                                            <Button
                                                                type="submit"
                                                                color="primary"
                                                                disabled={btnLoading}
                                                                size="sm"
                                                                style={{ width: "100%" }}
                                                            >
                                                                {btnLoading ? <Loader /> : t("common.save")}
                                                            </Button>
                                                        )}
                                                </div>
                                            </Form>
                                        </FormikProvider>
                                    </TabsContent>

                                    <TabsContent value="ar">
                                        {/* Arabic Version */}
                                        <FormikProvider value={formik}>
                                            <Form onSubmit={handleSubmit}>
                                                <CardContent className="!p-0 mt-4">
                                                    <ReactQuill
                                                        className="[&_.ql-editor]:h-[517px] rtl:[&_.ql-editor]:text-right"
                                                        value={values.description}
                                                        onChange={(value: any) => setFieldValue("description", value)}
                                                    />
                                                    {touched.description && typeof errors?.description === "string" && (
                                                        <span
                                                            className="text-danger"
                                                            dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
                                                            style={{
                                                                display: "block",
                                                                textAlign: isRtlLanguage(lng) ? "right" : "left",
                                                                fontSize: "14px",
                                                                color: "red",
                                                            }}
                                                        >
                                                            {errors.description}
                                                        </span>
                                                    )}
                                                </CardContent>
                                                <div className="d-flex align-items-center justify-content-end gap-1 mt-4">
                                                    {([UserType.COMPANY, UserType.ADMIN].includes(adminData.userType) ||
                                                        ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                                            permissions.includes("admin_cms_update")) ||
                                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                                            permissions.includes("company_cms_update"))) && (
                                                            <Button
                                                                type="submit"
                                                                color="primary"
                                                                disabled={btnLoading}
                                                                size="sm"
                                                                style={{ width: "100%" }}
                                                            >
                                                                {btnLoading ? <Loader /> : t("common.save")}
                                                            </Button>
                                                        )}
                                                </div>
                                            </Form>
                                        </FormikProvider>
                                    </TabsContent>

                                    <TabsContent value="hi">
                                        <FormikProvider value={formik}>
                                            <Form onSubmit={handleSubmit}>
                                                <CardContent className="!p-0 mt-4" dir={isRtlLanguage(lng) ? "rtl" : "ltr"}>
                                                    <ReactQuill
                                                        className="[&_.ql-editor]:h-[517px]"
                                                        value={values.description}
                                                        onChange={(value: any) => setFieldValue("description", value)}
                                                    />
                                                    {touched.description && typeof errors?.description === "string" && (
                                                        <span
                                                            className="text-danger"
                                                            dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
                                                            style={{
                                                                display: "block",
                                                                textAlign: isRtlLanguage(lng) ? "right" : "left",
                                                                fontSize: "14px",
                                                                color: "red",
                                                            }}
                                                        >
                                                            {errors.description}
                                                        </span>
                                                    )}
                                                </CardContent>
                                                <div className="d-flex align-items-center justify-content-end gap-1 mt-4">
                                                    {([UserType.COMPANY, UserType.ADMIN].includes(adminData.userType) ||
                                                        ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                                            permissions.includes("admin_cms_update")) ||
                                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                                            permissions.includes("company_cms_update"))) && (
                                                            <Button
                                                                type="submit"
                                                                color="primary"
                                                                disabled={btnLoading}
                                                                size="sm"
                                                                style={{ width: "100%" }}
                                                            >
                                                                {btnLoading ? <Loader /> : t("common.save")}
                                                            </Button>
                                                        )}
                                                </div>
                                            </Form>
                                        </FormikProvider>
                                    </TabsContent>

                                    <TabsContent value="ur">
                                        <FormikProvider value={formik}>
                                            <Form onSubmit={handleSubmit}>
                                                <CardContent className="!p-0 mt-4">
                                                    <ReactQuill
                                                        className="[&_.ql-editor]:h-[517px] rtl:[&_.ql-editor]:text-right"
                                                        value={values.description}
                                                        onChange={(value: any) => setFieldValue("description", value)}
                                                    />
                                                    {touched.description && typeof errors?.description === "string" && (
                                                        <span
                                                            className="text-danger"
                                                            dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
                                                            style={{
                                                                display: "block",
                                                                textAlign: isRtlLanguage(lng) ? "right" : "left",
                                                                fontSize: "14px",
                                                                color: "red",
                                                            }}
                                                        >
                                                            {errors.description}
                                                        </span>
                                                    )}
                                                </CardContent>
                                                <div className="d-flex align-items-center justify-content-end gap-1 mt-4">
                                                    {([UserType.COMPANY, UserType.ADMIN].includes(adminData.userType) ||
                                                        ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                                            permissions.includes("admin_cms_update")) ||
                                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                                            permissions.includes("company_cms_update"))) && (
                                                            <Button
                                                                type="submit"
                                                                color="primary"
                                                                disabled={btnLoading}
                                                                size="sm"
                                                                style={{ width: "100%" }}
                                                            >
                                                                {btnLoading ? <Loader /> : t("common.save")}
                                                            </Button>
                                                        )}
                                                </div>
                                            </Form>
                                        </FormikProvider>
                                    </TabsContent>
                                </Tabs>
                            </TabsContent>
                        )}

                        <TabsContent value="terms-condition">
                            <TermsAndConditionContainer t={t} title={t("cms.terms_condition")} lng={lng} />
                        </TabsContent>
                        <TabsContent value="end-user-license">
                            <EndUserLicenseContainer t={t} title={t("cms.end_user_license")} lng={lng} />
                        </TabsContent>
                    </div>
                </Tabs>
            </Card>
        </>
    );
};

export default PrivacyPolicyContainer;
