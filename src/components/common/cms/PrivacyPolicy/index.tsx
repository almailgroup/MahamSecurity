"use client";
import { Form, FormikProvider, useFormik } from "formik";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "react-query";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { toast } from "react-toastify";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LeavePolicyValidationSchema } from "@/validation/validations";
import Loading from "../../loader";
import { Loader } from "lucide-react";
import { listCms, addUpdateCms } from "@/actions/cmsAction";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EndUserLicenseContainer from "../../cms/EndUserLicense";
import TermsAndConditionContainer from "../../cms/TermsCondition";


import permissionProvider from "@/context/PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";

interface Props {
    t: (key: string) => string;
    lng: string;
}

const PrivacyPolicyContainer = ({ t, lng }: Props) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    const {
        data: privacyPolicyData,
        refetch,
        isFetching: isLoadingTermAndCondition,
    } = useQuery(
        useMemo(() => ["get-privacy-policy", 1], []),
        async () => {
            const response = await listCms(1);
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const { mutateAsync: updatePrivacyPolicy } = useMutation(
        async (data: any) => {
            return await addUpdateCms({ ...data, type: 1 });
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
                LeavePolicyValidationSchema.parse(values);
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
            {isLoadingTermAndCondition ? (
                <Loading />
            ) : (
                <Card className="">
                    <Tabs defaultValue="privacy-policy" className="">
                        <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4 py-2 xl:py-4 rtl:justify-end">
                            {/* <CardTitle>{title}</CardTitle> */}
                            {/* {([UserType.COMPANY].includes(adminData.userType) ||
                                ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("cms_list"))) && ( */}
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
                        <div className="tabs p-4 xl:p-6 pt-0 xl:pt-0">
                            <TabsContent value="privacy-policy">
                                <FormikProvider value={formik}>
                                    <Form onSubmit={handleSubmit}>
                                        <CardContent className="!p-0 mt-4" dir={lng === "ar" ? "rtl" : "ltr"}>
                                            <ReactQuill
                                                className="[&_.ql-editor]:h-[517px]"
                                                value={values.description}
                                                onChange={(value: any) => {
                                                    setFieldValue("description", value);
                                                }}
                                            />
                                            {touched.description &&
                                                typeof errors?.description === "string" && (
                                                    <span
                                                        className="text-danger"
                                                        style={{
                                                            bottom: "-18px",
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
                                                {([UserType.COMPANY, UserType.ADMIN].includes(adminData.userType) ||
                                                    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_cms_update")) ||
                                                    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("company_cms_update"))) && (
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
                            <TabsContent value="terms-condition">
                                <TermsAndConditionContainer t={t} title={t("cms.terms_condition")} lng={lng} />
                            </TabsContent>
                            <TabsContent value="end-user-license">
                                <EndUserLicenseContainer t={t} title={t("cms.end_user_license")} lng={lng} />
                            </TabsContent>
                        </div>
                    </Tabs>
                </Card >
            )}
        </>
    );
};

export default PrivacyPolicyContainer
