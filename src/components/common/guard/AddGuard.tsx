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
import { addSite } from "@/actions/authAction";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { useFieldArray, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { LocateFixed } from "lucide-react";
import GoogleMapModal from '../../components/models/GoogleMapModal';





type Permission = {
    _id: string;
    showName: string;
};

const AddGuard = ({ t }: { t: (key: string) => string }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const [countryId, setCountryId] = useState<any>()
    const [stateId, setStateId] = useState<any>()
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [locationFiledDisable, setLocationFiledDisable] = useState<boolean>(true);
    const [allLocationData, setAllLocationData] = useState<any>();

    const form = useForm<FormValues>({
        // resolver: zodResolver(formSchema),
        reValidateMode: "onChange",
        mode: "onChange",
        // defaultValues,
    })

    const { data: countryData, isFetching: isFetchingCountry, isLoading: isLoadingCountry, refetch: refetchCountry,
    } = useQuery({
        queryKey: ["countryData"],
        queryFn: async () => {
            const res = await getCountryApi();
            return res.data.packages;
        },
        enabled: true,
        refetchOnWindowFocus: false,
    });

    const { data: stateData, isFetching: isFetchingState, isLoading: isLoadingState, refetch: refetchState,
    } = useQuery({
        queryKey: ["stateData"],
        queryFn: async () => {
            const res = await getStateApi();
            return res.data.packages;
        },
        enabled: true,
        refetchOnWindowFocus: false,
    });



    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            name: "",
            email: "",
            mobile: "",
            password: "",
            gender: "",
            dateOfBirth: "",
            height: "",
            weight: "",
            language: "",
            guardType: "",
            joinDate: "",
            street: "",
            city: "",
            state: "",
            country: "",
            zipcode: "",
            address: "",
            notes: "",
            guardDocument: [],
            location: {
                type: "Point",
                coordinates: [0, 0],
            },
            countryId: "",
            stateId: "",
            cityId: "",
        },

        validateOnBlur: false,
        onSubmit: async (values) => {
            setBtnLoading(true);
            await addSiteApi(values);
        },
    });

    const handleFindLocation = () => {
        setIsModalOpen(true);
    };

    const handleClickLocationData = (data: any) => {
        setAllLocationData(data);
        setLocationFiledDisable(false);
    };

    const { mutateAsync: addSiteApi } = useMutation(
        async (data: any) => {
            return await addSite(data);
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success("Site added successfully.");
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
                <CardTitle>{t("guard_module.add_guard")}</CardTitle>
                <div className="flex justify-end items-center gap-2">
                    <Button className={'ps-2'} size={'sm'} onClick={() => router.back()}><ArrowLeft className="me-1" /> Back</Button>
                </div>
            </CardHeader>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">

                            {/* Two fields per row */}
                            <div className="grid grid-cols-2 gap-4">
                                {/* Name */}
                                <div>
                                    <label htmlFor="name" className="block text-sm font-bold">{t("guard_module.name")}</label>
                                    <Input id="name" type="text" placeholder={t("guard_module.enter_name")} {...getFieldProps("name")} />
                                    <ErrorMessage name="name" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Email */}
                                <div>
                                    <label htmlFor="email" className="block text-sm font-bold">{t("guard_module.email")}</label>
                                    <Input id="email" type="email" placeholder={t("guard_module.enter_email")} {...getFieldProps("email")} />
                                    <ErrorMessage name="email" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Mobile */}
                                <div>
                                    <label htmlFor="mobile" className="block text-sm font-bold">{t("guard_module.mobile")}</label>
                                    <Input id="mobile" type="text" placeholder={t("guard_module.enter_mobile")} {...getFieldProps("mobile")} />
                                    <ErrorMessage name="mobile" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Password */}
                                <div>
                                    <label htmlFor="password" className="block text-sm font-bold">{t("guard_module.password")}</label>
                                    <Input id="password" type="password" placeholder={t("guard_module.enter_password")} {...getFieldProps("password")} />
                                    <ErrorMessage name="password" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Gender */}
                                <div>
                                    <label htmlFor="gender" className="block text-sm font-bold">{t("guard_module.gender")}</label>
                                    <Input id="gender" type="text" placeholder={t("guard_module.enter_gender")} {...getFieldProps("gender")} />
                                    <ErrorMessage name="gender" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Date of Birth */}
                                <div>
                                    <label htmlFor="dateOfBirth" className="block text-sm font-bold">{t("guard_module.date_of_birth")}</label>
                                    <Input id="dateOfBirth" type="date" {...getFieldProps("dateOfBirth")} />
                                    <ErrorMessage name="dateOfBirth" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Height */}
                                <div>
                                    <label htmlFor="height" className="block text-sm font-bold">{t("guard_module.height")}</label>
                                    <Input id="height" type="number" placeholder={t("guard_module.enter_height")} {...getFieldProps("height")} />
                                    <ErrorMessage name="height" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Weight */}
                                <div>
                                    <label htmlFor="weight" className="block text-sm font-bold">{t("guard_module.weight")}</label>
                                    <Input id="weight" type="number" placeholder={t("guard_module.enter_weight")} {...getFieldProps("weight")} />
                                    <ErrorMessage name="weight" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Language */}
                                <div>
                                    <label htmlFor="language" className="block text-sm font-bold">{t("guard_module.language")}</label>
                                    <Input id="language" type="text" placeholder={t("guard_module.enter_language")} {...getFieldProps("language")} />
                                    <ErrorMessage name="language" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Guard Type */}
                                <div>
                                    <label htmlFor="guardType" className="block text-sm font-bold">{t("guard_module.guard_type")}</label>
                                    <Input id="guardType" type="text" placeholder={t("guard_module.enter_guard")} {...getFieldProps("guardType")} />
                                    <ErrorMessage name="guardType" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Join Date */}
                                <div>
                                    <label htmlFor="joinDate" className="block text-sm font-bold">{t("guard_module.join_date")}</label>
                                    <Input id="joinDate" type="date" {...getFieldProps("joinDate")} />
                                    <ErrorMessage name="joinDate" component="span" className="pt-1 text-red-500 text-md" />
                                </div>


                                <div className="mb-4 col-span-2">
                                    <FormField
                                        control={form.control}
                                        name="areaNumber"
                                        render={({ field }) => (
                                            <FormItem className="space-y-2.5">
                                                <FormLabel className="text-sm font-semibold text-dark">
                                                    Area and Number
                                                </FormLabel>
                                                <FormControl>
                                                    <div className="relative">
                                                        <Input
                                                            {...field}
                                                            disabled={locationFiledDisable}
                                                            className="py-3.5 pe-12 text-sm bg-primary/10 border-border"
                                                            placeholder="Enter Area and Number"
                                                            value={field.value}
                                                        />
                                                        <span className="absolute top-1/2 right-4 -translate-y-1/2">
                                                            <LocateFixed
                                                                className="w-6 h-6 text-primary cursor-pointer"
                                                                onClick={handleFindLocation}
                                                            />
                                                        </span>
                                                    </div>
                                                </FormControl>
                                                <FormControl></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>

                                {/* Address */}
                                {/* <div>
                                    <label htmlFor="address" className="block text-sm font-bold">{t("guard_module.full_address")}</label>
                                    <Input id="address" type="text" placeholder={t("guard_module.enter_full_address")} {...getFieldProps("address")} />
                                    <ErrorMessage name="address" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}

                                {/* Street */}
                                <div>
                                    <label htmlFor="street" className="block text-sm font-bold">{t("guard_module.street")}</label>
                                    <Input id="street" type="text" placeholder={t("guard_module.enter_street_address")} {...getFieldProps("street")} />
                                    <ErrorMessage name="street" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* City */}
                                <div>
                                    <label htmlFor="city" className="block text-sm font-bold">{t("guard_module.city")}</label>
                                    <Input id="city" type="text" placeholder={t("guard_module.enter_city")} {...getFieldProps("city")} />
                                    <ErrorMessage name="city" component="span" className="pt-1 text-red-500 text-md" />
                                </div>


                                <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-4 gap-2">
                                    <FormField
                                        disabled={true}
                                        control={form.control}
                                        name="country"
                                        render={({ field }) => (
                                            <FormItem className="sm:space-y-2 space-y-1">
                                                <FormLabel className="text-sm font-semibold text-dark">Country</FormLabel>
                                                <Select
                                                    disabled={true}
                                                    onValueChange={(field) => {
                                                        form.setValue("country", field)
                                                        setCountryId(field)
                                                    }}
                                                    defaultValue={field.value}
                                                    value={field.value}
                                                >
                                                    <SelectTrigger className="input-class text-muted min-w-[130px]">
                                                        <SelectValue placeholder="Select Country" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectGroup>
                                                            <SelectLabel>Select Country</SelectLabel>
                                                            {countryData?.map((country: any) => (
                                                                <SelectItem key={country._id} value={country._id}>
                                                                    {country.title}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectGroup>

                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        disabled={true}
                                        control={form.control}
                                        name="state"
                                        render={({ field }) => (
                                            <FormItem className="sm:space-y-2 space-y-1">
                                                <FormLabel className="text-sm font-semibold text-dark">State</FormLabel>
                                                <Select
                                                    disabled={true}
                                                    onValueChange={field.onChange}
                                                    defaultValue={field.value || ""}
                                                    value={field.value || ""}
                                                >
                                                    <SelectTrigger className="input-class text-muted min-w-[130px]">
                                                        <SelectValue placeholder="Select State" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectGroup>
                                                            <SelectLabel>Select State</SelectLabel>
                                                            {stateData?.map((state: any) => (
                                                                <SelectItem key={state._id} value={state._id}>
                                                                    {state.title}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectGroup>

                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                                {/* State */}
                                {/* <div>
                                    <label htmlFor="state" className="block text-sm font-bold">{t("guard_module.state")}</label>
                                    <Input id="state" type="text" placeholder={t("guard_module.enter_state")} {...getFieldProps("state")} />
                                    <ErrorMessage name="state" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}

                                {/* Country */}
                                {/* <div>
                                    <label htmlFor="country" className="block text-sm font-bold">{t("guard_module.country")}</label>
                                    <Input id="country" type="text" placeholder={t("guard_module.enter_country")} {...getFieldProps("country")} />
                                    <ErrorMessage name="country" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}

                                {/* Zipcode */}
                                <div>
                                    <label htmlFor="zipcode" className="block text-sm font-bold">{t("guard_module.zipcode")}</label>
                                    <Input id="zipcode" type="text" placeholder={t("guard_module.enter_zipcode")} {...getFieldProps("zipcode")} />
                                    <ErrorMessage name="zipcode" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Notes */}
                                <div>
                                    <label htmlFor="notes" className="block text-sm font-bold">{t("guard_module.notes")}</label>
                                    <Input id="notes" type="text" placeholder={t("guard_module.enter_notes")} {...getFieldProps("notes")} />
                                    <ErrorMessage name="notes" component="span" className="pt-1 text-red-500 text-md" />
                                </div>
                            </div>

                            {/* Submit Button */}
                            <div className="border-t border-border pt-4">
                                <Button type="submit" disabled={btnLoading} className="w-full">
                                    {btnLoading ? <Loader /> : "Submit"}
                                </Button>
                            </div>
                        </form>

                    </FormikProvider>
                </div>

            </CardContent>
            <GoogleMapModal
                open={isModalOpen}
                close={() => setIsModalOpen(false)}
                handleClickLocationData={handleClickLocationData}
                // doctorProfileData={doctorProfileData}
                locationData={allLocationData}
            />
        </Card>
    );
};

export default AddGuard;
