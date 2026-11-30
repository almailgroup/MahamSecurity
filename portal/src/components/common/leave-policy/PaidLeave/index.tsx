"use client";
import { Form, FormikProvider, useFormik } from "formik";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "react-query";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { toast } from "react-toastify";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { leavePolicyValidationSchema } from "@/validation/validations";
import Loading from "../../loader";
import { Loader } from "lucide-react";
import { listLeavePolicy, addUpdateLeavePolicy } from "@/actions/leavePolicy";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import UnpaidLeaveContainer from "../../leave-policy/UnpaidLeave";
import FloaterLeaveContainer from "../../leave-policy/FloaterLeave";
import CompOffLeaveContainer from "../../leave-policy/CompOffLeave";

import permissionProvider from "@/context/PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import { isRtlLanguage } from "@/i18n/settings";
import type { ContentPolicyLang } from "@/constants/contentPolicyLanguages";

interface Props {
    t: (key: string) => string;
    lng: string;
}

const PaidLeaveContainer = ({ t, lng }: Props) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const [language, setLanguage] = useState<ContentPolicyLang>("en");

    const {
        data: paidLeaveData,
        refetch,
        isFetching: isLoadingTermAndCondition,
    } = useQuery(
        useMemo(() => ["get-leave-policy", 1, language], [language]),
        async () => {
            const response = await listLeavePolicy(1, language);
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const { mutateAsync: updatePaidLeave } = useMutation(
        async (data: any) => {
            return await addUpdateLeavePolicy({ ...data, leaveType: 1, lang: language });
        },
        {
            onSuccess: (res) => {
                setBtnLoading(false);
                refetch();
                toast.success(t("leavePolicy.paid_leave_updated_successfully"));
            },
            onError: (error: any) => {
                setBtnLoading(false);
                const errorMessage = error?.data?.data.message;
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
            id: paidLeaveData?._id || "",
            description: paidLeaveData?.description || "",
            leaveType: 1,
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
            await updatePaidLeave(values);
        },
    });

    const { handleSubmit, setFieldValue, touched, errors, values } = formik;

    return (
        <>
            {isLoadingTermAndCondition ? (
                <Loading />
            ) : (
                <Card className="">
                    <Tabs defaultValue="paid-leave" className="">
                        <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4 py-2 xl:py-4 rtl:justify-end">
                            {([UserType.COMPANY].includes(adminData.userType) ||
                                ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                    permissions.includes("leave_policy_list"))) && (
                                    <TabsList className="h-[unset] flex w-max gap-3 p-2 rtl:flex-row-reverse">
                                        <TabsTrigger value="paid-leave" className="dark:data-[state=active]:bg-primary">
                                            <span className="me-2">{t("leavePolicy.paid_leave")}</span>
                                        </TabsTrigger>
                                        <TabsTrigger value="unpaid-leave" className="dark:data-[state=active]:bg-primary">
                                            <span className="me-2">{t("leavePolicy.unpaid_leave")}</span>
                                        </TabsTrigger>
                                        <TabsTrigger value="floater-leave" className="dark:data-[state=active]:bg-primary">
                                            <span className="me-2">{t("leavePolicy.floater_leave")}</span>
                                        </TabsTrigger>
                                        <TabsTrigger value="compoff-leave" className="dark:data-[state=active]:bg-primary">
                                            <span className="me-2">{t("leavePolicy.compoff_leave")}</span>
                                        </TabsTrigger>
                                    </TabsList>
                                )}
                        </CardHeader>

                        <div className="tabs p-4 xl:p-6 pt-2 xl:pt-2">
                            {/* Paid Leave */}
                            <TabsContent value="paid-leave">
                                <Tabs
                                    value={language}
                                    className="mb-4"
                                    dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
                                    onValueChange={(val) => {
                                        const newLang = val as ContentPolicyLang;
                                        setLanguage(newLang);

                                        // update formik values based on language
                                        if (paidLeaveData) {
                                            setFieldValue("description", paidLeaveData[newLang]?.description || "");
                                        }
                                    }}
                                >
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
                                                <div className="flex justify-end gap-2 mt-4">
                                                    {([UserType.COMPANY].includes(adminData.userType) ||
                                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                                            permissions.includes("leave_policy_upsert"))) && (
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

                                    {/* Arabic */}
                                    <TabsContent value="ar">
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
                                                {
                                                    <div className="d-flex align-items-center justify-content-end gap-1 mt-4">
                                                        {([UserType.COMPANY].includes(adminData.userType) ||
                                                            ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                                                permissions.includes("leave_policy_upsert"))) && (
                                                                <Button
                                                                    type="submit"
                                                                    color="primary"
                                                                    style={{ width: "100%" }}
                                                                    disabled={btnLoading}
                                                                    size={"sm"}
                                                                >
                                                                    {btnLoading ? <Loader /> : t("common.save") || "Save"}
                                                                </Button>
                                                            )}
                                                    </div>
                                                }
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
                                                <div className="flex justify-end gap-2 mt-4">
                                                    {([UserType.COMPANY].includes(adminData.userType) ||
                                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                                            permissions.includes("leave_policy_upsert"))) && (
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
                                                {
                                                    <div className="d-flex align-items-center justify-content-end gap-1 mt-4">
                                                        {([UserType.COMPANY].includes(adminData.userType) ||
                                                            ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                                                permissions.includes("leave_policy_upsert"))) && (
                                                                <Button
                                                                    type="submit"
                                                                    color="primary"
                                                                    style={{ width: "100%" }}
                                                                    disabled={btnLoading}
                                                                    size={"sm"}
                                                                >
                                                                    {btnLoading ? <Loader /> : t("common.save") || "Save"}
                                                                </Button>
                                                            )}
                                                    </div>
                                                }
                                            </Form>
                                        </FormikProvider>
                                    </TabsContent>
                                </Tabs>
                            </TabsContent>

                            {/* Other leave types */}
                            <TabsContent value="unpaid-leave">
                                <UnpaidLeaveContainer t={t} title={t("leavePolicy.unpaid_leave")} lng={lng} />
                            </TabsContent>

                            <TabsContent value="floater-leave">
                                <FloaterLeaveContainer t={t} title={t("leavePolicy.floater_leave")} lng={lng} />
                            </TabsContent>

                            <TabsContent value="compoff-leave">
                                <CompOffLeaveContainer t={t} title={t("leavePolicy.compoff_leave")} lng={lng} />
                            </TabsContent>
                        </div>
                    </Tabs>
                </Card>
            )}
        </>
    );
};

export default PaidLeaveContainer;
