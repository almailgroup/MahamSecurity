"use client";
import { Form, FormikProvider, useFormik } from "formik";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "react-query";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { toast } from "react-toastify";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LeavePolicyValidationSchema } from "@/validation/validations";
import Loading from "../../loader";
import { Loader } from "lucide-react";
import { listLeavePolicy, addUpdateLeavePolicy, } from "@/actions/leavePolicy";
import permissionProvider from "@/context/PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";

interface Props {
    t: (key: string) => string;
    title: string;
    lng: string;
}

const CompOffLeaveContainer = ({ t, title, lng }: Props) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const [btnLoading, setBtnLoading] = useState(false);
    const [compOffLeaveDataNew, setCompOffLeaveDataNew] = useState<any>();

    const {
        refetch,
        isFetching: isLoadingTermAndCondition,
    } = useQuery(
        useMemo(() => ["get-leave-policy", 3], []),
        async () => {
            const response = await listLeavePolicy(3);
            setCompOffLeaveDataNew(response?.data);
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const { mutateAsync: updateCompOffLeave } = useMutation(
        async (data: any) => {
            return await addUpdateLeavePolicy({ ...data, leaveType: 3 });
        },
        {
            onSuccess: (res) => {
                setBtnLoading(false);
                refetch();
                toast.success(t("leavePolicy.compoff_leave_updated_successfully"));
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
            id: compOffLeaveDataNew?._id || "",
            description: compOffLeaveDataNew?.description || "",
            leaveType: 3,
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
            await updateCompOffLeave(values);
        },
    });


    const { handleSubmit, setFieldValue, touched, errors, values } = formik;

    return (
        <>
            {isLoadingTermAndCondition ? (
                <Loading />
            ) : (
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
                            {touched.description && typeof errors?.description === "string" && (
                                <span className="text-danger" style={{ bottom: "-18px", fontSize: "14px", color: "red" }}>
                                    {errors.description}
                                </span>
                            )}
                        </CardContent>
                        {
                            <div className="d-flex align-items-center justify-content-end gap-1 mt-4">
                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("leave_policy_upsert"))) && (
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
            )}
        </>
    );
};

export default CompOffLeaveContainer;
