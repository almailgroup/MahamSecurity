"use client";
import { Form, FormikProvider, useFormik } from "formik";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "react-query";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { toast } from "react-toastify";
import { CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { leavePolicyValidationSchema } from "@/validation/validations";
import Loading from "../../loader";
import { Loader } from "lucide-react";
import { listLeavePolicy, addUpdateLeavePolicy, } from "@/actions/leavePolicy";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { isRtlLanguage } from "@/i18n/settings";
import type { ContentPolicyLang } from "@/constants/contentPolicyLanguages";
interface Props {
    t: (key: string) => string;
    title: string;
    lng: string;
}

const UnpaidLeaveContainer = ({ t, title, lng }: Props) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const [btnLoading, setBtnLoading] = useState(false);
    const [unPaidLeaveDataNew, setUnpaidLeaveDataNew] = useState<any>();
    const [language, setLanguage] = useState<ContentPolicyLang>("en");

    const {
        refetch,
        isFetching: isLoadingTermAndCondition,
    } = useQuery(
        useMemo(() => ["get-leave-policy", 2, language], [language]),
        async () => {
            const response = await listLeavePolicy(2, language);
            setUnpaidLeaveDataNew(response?.data);
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const { mutateAsync: updateUnPaidLeave } = useMutation(
        async (data: any) => {
            return await addUpdateLeavePolicy({ ...data, leaveType: 2, lang: language });
        },
        {
            onSuccess: (res) => {
                setBtnLoading(false);
                refetch();
                toast.success(t("leavePolicy.unpaid_leave_updated_successfully"));
            },
            onError: (error: any) => {
                setBtnLoading(false);
                const errorMessage = error?.data.message;
                if (errorMessage) {
                    toast.error(errorMessage);
                } else {
                    toast.error(t("leavePolicy.something_went_wrong"));
                }
            },
        }
    );

    const formik = useFormik({
        initialValues: {
            id: unPaidLeaveDataNew?._id || "",
            description: unPaidLeaveDataNew?.description || "",
            leaveType: 2,
        },
        enableReinitialize: true,
        validate: async (values) => {
            try {
                leavePolicyValidationSchema(t).parse(values);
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
            await updateUnPaidLeave(values);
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
                        if (unPaidLeaveDataNew) {
                            setFieldValue(
                                "description",
                                unPaidLeaveDataNew[newLang]?.description || ""
                            );
                        }
                    }}
                >
                    {/* Language Switch Tabs */}
                    <TabsList className={`w-max gap-3 p-2 ${isRtlLanguage(lng) ? "flex-row-reverse" : ""}`}>
                        <TabsTrigger value="en">{t("language.english")}</TabsTrigger>
                        <TabsTrigger value="ar">{t("language.arabic")}</TabsTrigger>
                        <TabsTrigger value="hi">{t("language.hindi")}</TabsTrigger>
                        <TabsTrigger value="ur">{t("language.urdu")}</TabsTrigger>
                    </TabsList>

                    {/* English */}
                    <TabsContent value="en">
                        <FormikProvider value={formik}>
                            <Form onSubmit={handleSubmit}>
                                <CardContent
                                    className="!p-0 mt-4" dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
                                >
                                    <ReactQuill
                                        className="[&_.ql-editor]:h-[517px]"
                                        value={values.description}
                                        onChange={(value: any) =>
                                            setFieldValue("description", value)
                                        }
                                    />
                                    {touched.description &&
                                        typeof errors?.description === "string" && (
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
                                    {([UserType.COMPANY].includes(adminData.userType) ||
                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                            permissions.includes("leave_policy_upsert"))) && (
                                            <Button
                                                type="submit"
                                                color="primary"
                                                style={{ width: "100%" }}
                                                disabled={btnLoading}
                                                size="sm"
                                            >
                                                {btnLoading ? <Loader /> : t("common.save")}
                                            </Button>
                                        )}
                                </div>
                            </Form>
                        </FormikProvider>
                    </TabsContent>

                    {/* Arabic */}
                    <TabsContent value="ar">
                        <FormikProvider value={formik}>
                            <Form onSubmit={handleSubmit}>
                                <CardContent className="!p-0 mt-4">
                                    <ReactQuill
                                        className="[&_.ql-editor]:h-[517px] rtl:[&_.ql-editor]:text-right"
                                        value={values.description}
                                        onChange={(value: any) =>
                                            setFieldValue("description", value)
                                        }
                                    />
                                    {touched.description &&
                                        typeof errors?.description === "string" && (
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
                                    {([UserType.COMPANY].includes(adminData.userType) ||
                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                            permissions.includes("leave_policy_upsert"))) && (
                                            <Button
                                                type="submit"
                                                color="primary"
                                                style={{ width: "100%" }}
                                                disabled={btnLoading}
                                                size="sm"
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
                                <CardContent
                                    className="!p-0 mt-4" dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
                                >
                                    <ReactQuill
                                        className="[&_.ql-editor]:h-[517px]"
                                        value={values.description}
                                        onChange={(value: any) =>
                                            setFieldValue("description", value)
                                        }
                                    />
                                    {touched.description &&
                                        typeof errors?.description === "string" && (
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
                                    {([UserType.COMPANY].includes(adminData.userType) ||
                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                            permissions.includes("leave_policy_upsert"))) && (
                                            <Button
                                                type="submit"
                                                color="primary"
                                                style={{ width: "100%" }}
                                                disabled={btnLoading}
                                                size="sm"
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
                                        onChange={(value: any) =>
                                            setFieldValue("description", value)
                                        }
                                    />
                                    {touched.description &&
                                        typeof errors?.description === "string" && (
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
                                    {([UserType.COMPANY].includes(adminData.userType) ||
                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                            permissions.includes("leave_policy_upsert"))) && (
                                            <Button
                                                type="submit"
                                                color="primary"
                                                style={{ width: "100%" }}
                                                disabled={btnLoading}
                                                size="sm"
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

export default UnpaidLeaveContainer;
