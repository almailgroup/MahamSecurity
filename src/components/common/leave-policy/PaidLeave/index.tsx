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
import { listLeavePolicy, addUpdateLeavePolicy, } from "@/actions/leavePolicy";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import UnpaidLeaveContainer from "../../leave-policy/UnpaidLeave";
import FloaterLeaveContainer from "../../leave-policy/FloaterLeave";
import CompOffLeaveContainer from "../../leave-policy/CompOffLeave";

import permissionProvider from "@/context/PermissionProvider";

interface Props {
  t: (key: string) => string;
  title: string;
}

const PaidLeaveContainer = ({ t, title }: Props) => {
    const { admin, permissions } = permissionProvider();
    const [btnLoading, setBtnLoading] = useState(false);

    const {
        data: paidLeaveData,
        refetch,
        isFetching: isLoadingPrivacy,
    } = useQuery(
        useMemo(() => ["get-leave-policy"], []),
        async () => {
            const response = await listLeavePolicy(1);
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const { mutateAsync: updatePaidLeave } = useMutation(
        async (data: any) => {
            return await addUpdateLeavePolicy({ ...data, leaveType: 1 });
        },
        {
            onSuccess: (res) => {
                setBtnLoading(false);
                refetch();
                toast.success("Paid leave updated successfully.");
            },
            onError: (error: any) => {
                setBtnLoading(false);
                const errorMessage = error?.data?.data.message;
                if (errorMessage) {
                    toast.error(errorMessage);
                } else {
                    toast.error("Something went wrong! Please try again");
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
            await updatePaidLeave(values);
        },
    });

    const { handleSubmit, setFieldValue, touched, errors, values } = formik;
    return (
        <>
            {isLoadingPrivacy ? (
                <Loading />
            ) : (
                <Card className="mb-6">
                    <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                        <CardTitle>{title}</CardTitle>
                    </CardHeader>
                    <div className="tabs p-4 xl:p-6 pt-0 xl:pt-0">
                        <Tabs defaultValue="paid-leave" className="">
                            <TabsList className="h-[unset] flex w-max gap-3 p-2">
                                <TabsTrigger
                                    className="relative w-max justify-center px-0 sm:px-2 after:absolute after:-right-2 after:w-[1px] after:h-[80%] after:bg-primary/50 !pe-0"
                                    value="paid-leave"
                                >
                                    <span className="me-2">{t("leavePolicy.paid_leave")}</span>
                                </TabsTrigger>
                                <TabsTrigger
                                    className="relative w-max justify-center px-0 sm:px-2 after:absolute after:-right-2 after:w-[1px] after:h-[80%] after:bg-primary/50 !pe-0"
                                    value="unpaid-leave"
                                >
                                    <span className="me-2">{t("leavePolicy.unpaid_leave")}</span>
                                </TabsTrigger>
                                <TabsTrigger
                                    className="w-max justify-center px-0 sm:px-2 !pe-0"
                                    value="compoff-leave"
                                >
                                    <span className="me-2">{t("leavePolicy.floater_leave")}</span>
                                </TabsTrigger>
                                <TabsTrigger
                                    className="w-max justify-center px-0 sm:px-2 !pe-0"
                                    value="floater-leave"
                                >
                                    <span className="me-2">{t("leavePolicy.compoff_leave")}</span>
                                </TabsTrigger>
                            </TabsList>
                            <TabsContent value="paid-leave">
                                <FormikProvider value={formik}>
                                    <Form onSubmit={handleSubmit}>
                                        <CardContent className="!p-0 mt-4">
                                            <ReactQuill
                                                className="[&_.ql-editor]:h-[300px]"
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
                                                <Button
                                                    type="submit"
                                                    color="primary"
                                                    style={{ width: "100%" }}
                                                    disabled={btnLoading}
                                                    size={"sm"}
                                                >
                                                    {btnLoading ? <Loader /> : "Save"}
                                                </Button>
                                            </div>
                                        }
                                    </Form>
                                </FormikProvider>
                            </TabsContent>
                            <TabsContent value="unpaid-leave">
                                <UnpaidLeaveContainer t={t} title={t("leavePolicy.unpaid_leave")} />
                            </TabsContent>
                            <TabsContent value="floater-leave">
                                <FloaterLeaveContainer t={t} title={t("leavePolicy.floater_leave")} />
                            </TabsContent>
                            <TabsContent value="compoff-leave">
                                <CompOffLeaveContainer t={t} title={t("leavePolicy.compoff_leave")}/>
                            </TabsContent>
                        </Tabs>
                    </div>
                </Card>
            )}
        </>
    );
};

export default PaidLeaveContainer;
