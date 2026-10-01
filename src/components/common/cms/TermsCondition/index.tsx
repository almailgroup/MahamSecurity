"use client";
import { Form, FormikProvider, useFormik } from "formik";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "react-query";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { toast } from "react-toastify";
import { CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cmsContentValidationSchema } from "@/validation/validations";
import Loading from "../../loader";
import { Loader } from "lucide-react";
import { listCms, addUpdateCms } from "@/actions/cmsAction";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isRtlLanguage } from "@/i18n/settings";
import type { ContentPolicyLang } from "@/constants/contentPolicyLanguages";

interface Props {
    t: (key: string) => string;
    title: string;
    lng: string;
}

const TermsAndConditionContainer = ({ t, title, lng }: Props) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const [btnLoading, setBtnLoading] = useState(false);
    const [termsAndConditionData, setTermsAndConditionData] = useState<any>();
    const [language, setLanguage] = useState<ContentPolicyLang>("en");

    const { refetch, isFetching: isLoadingTermAndCondition } = useQuery(
        useMemo(() => ["get-terms-condition", 2, language], [language]),
        async () => {
            const response = await listCms(2, language);
            setTermsAndConditionData(response?.data);
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const { mutateAsync: updateTermsAndCondition } = useMutation(
        async (data: any) => {
            return await addUpdateCms({ ...data, type: 2, lang: language });
        },
        {
            onSuccess: (res) => {
                setBtnLoading(false);
                refetch();
                toast.success(t("cms.terms_condition_updated_successfully"));
            },
            onError: (error: any) => {
                setBtnLoading(false);
                const errorMessage = error?.data.message;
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
            id: termsAndConditionData?._id || "",
            description: termsAndConditionData?.description || "",
            type: 2,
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
            await updateTermsAndCondition(values);
        },
    });

    const { handleSubmit, setFieldValue, touched, errors, values } = formik;

    return (
        <>
            {isLoadingTermAndCondition ? (
                <Loading />
            ) : (
                <Tabs
                    value={language}
                    className="mb-4"
                    dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
                    onValueChange={(val) => {
                        const newLang = val as ContentPolicyLang;
                        setLanguage(newLang);

                        // Update Formik field when language changes
                        if (termsAndConditionData) {
                            setFieldValue("description", termsAndConditionData[newLang]?.description || "");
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
                                                bottom: "-18px",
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
                                                bottom: "-18px",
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
                                                bottom: "-18px",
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
                                                bottom: "-18px",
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
            )}
        </>
    );
};

export default TermsAndConditionContainer;
