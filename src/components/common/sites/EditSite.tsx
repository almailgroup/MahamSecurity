"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useMemo } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Loader } from "lucide-react";
// import { roleValidationSchema } from "@/validation/validations";
// import { addRole, addSite, permissionList } from "@/actions/authAction";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { handleApiError } from "@/lib/validation";
import { addSite, editSite } from "@/actions/authAction";

type Permission = {
    _id: string;
    showName: string;
};

const EditSite = ({ t }: { t: (key: string) => string }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            name: "",
            email: "",
            mobile: "",
            password: "",
            location: {
                type: "Point",
                coordinates: [0, 0],
            },
            address: {
                fullAddress: "",
                country: "",
                state: "",
                city: "",
                street: "",
                zipCode: "",
            },
            countryId: "",
            stateId: "",
            cityId: "",
        },
        validateOnBlur: false,
        onSubmit: async (values) => {
            setBtnLoading(true);
            await editSiteApi(values);
        },
    });

    const { mutateAsync: editSiteApi } = useMutation(
            async (data: any) => {
                return await editSite(data);
            },
            {
                onSuccess: async (data: any) => {
                    const errorStatus = data?.status;
                    if (errorStatus == 2) {
                        handleApiError(data?.error, setFieldError);
                    } else {
                        toast.success("Site updated successfully.");
                        router.push(`site/list`);
                        queryClient.invalidateQueries(["SiteList"]);
                    }
                    setBtnLoading(false);
                },
                onError: (error) => {
                    setBtnLoading(false);
                },
            }
        );

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values } = formik;

    return (
        <Card className="mb-6">
            <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                <CardTitle>{t("site.edit_site")}</CardTitle>
                <div className="flex justify-end items-center gap-2">
                    <Button className={'ps-2'} size={'sm'} onClick={() => router.back()}><ArrowLeft className="me-1" /> Back</Button>
                </div>
            </CardHeader>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                            <label htmlFor="name" className="block text-sm font-bold">
                                Admin User Role
                            </label>
                            <div>
                                <Input
                                    id="name"
                                    type="text"
                                    placeholder="Enter admin user role"
                                    {...getFieldProps("roleName")}
                                />
                                <ErrorMessage
                                    name="roleName"
                                    component="span"
                                    className="pt-1 text-red-500 text-md"
                                />
                            </div>

                        

                            <div className="border-t border-border pt-4">
                                <Button type="submit" disabled={btnLoading} className="w-full">
                                    {btnLoading ? <Loader /> : "Submit"}
                                </Button>
                            </div>
                        </form>
                    </FormikProvider>
                </div>
            </CardContent>
        </Card>
    );
};

export default EditSite;
