"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useMemo } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Calendar, ChevronRight, Loader, Mail, X, ArrowLeft } from "lucide-react";
// import { roleValidationSchema } from "@/validation/validations";
import { useRouter } from "next/navigation";
import { InputPassWord } from "@/components/ui/input-password";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { handleApiError } from "@/lib/validation";
import { countriesList, stateList, citiesList, addGuardApi, getGuardTypeList } from "@/actions/authAction";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { useFieldArray, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { LocateFixed } from "lucide-react";
import GoogleMapModal from "@/modals/GoogleMapModal"
import Image from "next/image";
import PhoneInput from "@/components/ui/phone-input";
import { InputIcon } from "@/components/ui/input-icon";







type Permission = {
    _id: string;
    showName: string;
};

const formatDateForInput = (date: Date | null) => {
    if (!date) return "";
    return new Date(date).toISOString().split("T")[0];
};

const todayDate = new Date().toISOString().split("T")[0];

const AddGuard = ({ t }: { t: (key: string) => string }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const [countryId, setCountryId] = useState<any>()
    const [stateId, setStateId] = useState<any>()
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [locationFiledDisable, setLocationFiledDisable] = useState<boolean>(true);
    const [allLocationData, setAllLocationData] = useState<any>();
    const [selectedImages, setSelectedImages] = useState<File[]>([]);
    const [guardDocument, setGuardDocument] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);

    type GuardDoc = {
        name: string;
        size: number;
        type: string;
        path: string;
        thumbnail: string | null;
    };


    // country list
    const listCountriesQueryKey: [string] = useMemo(() => ["list-countries"], [])
    const { data: countriesData, isFetching: countryFetching } = useQuery(
        listCountriesQueryKey,
        async () => {
            const response = await countriesList({ params: { isAll: 1 } })
            return response?.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        },
    )

    // state list
    const listStatesQueryKey: [string, any] = useMemo(() => ["list-states", countryId], [countryId])
    const { data: statesData, isFetching: stateFetching } = useQuery(
        listStatesQueryKey,
        async () => {
            if (countryId) {
                const response = await stateList(countryId)
                return response?.data
            }
        },
        {
            enabled: !!countryId,
            refetchOnWindowFocus: false,
        },
    )
    console.log(statesData, "statesData")

    // city list
    const listCityQueryKey: [string, any] = useMemo(() => ["list-cities", stateId], [stateId])
    const { data: citiesData, isFetching: cityFetching } = useQuery(
        listCityQueryKey,
        async () => {
            if (stateId) {
                const response = await citiesList(stateId)
                return response?.data
            }
        },
        {
            enabled: !!stateId,
            refetchOnWindowFocus: false,
        },
    )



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
            guard: "",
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

            console.log("values Guard", values);

            setBtnLoading(true);
            await addGuardApi(values);
        },
    });

    const { data: guardTypeData, isFetching, isLoading, refetch, } = useQuery(
        ["guardTypeList", currentPage, limit],
        () =>
            getGuardTypeList({
                page: currentPage,
                limit: limit,
            }),
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );


    const handleFindLocation = () => {
        setIsModalOpen(true);
    };

    const handleClickLocationData = (data: any) => {
        setAllLocationData(data);
        setLocationFiledDisable(false);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);

        const uploadedDocs = files.map((file: File) => ({
            name: file.name,
            size: file.size,
            type: file.type,
            path: URL.createObjectURL(file), // Replace with real upload path in production
            thumbnail: null,
        }));

        // Set to Formik's guardDocument
        formik.setFieldValue("guardDocument", [
            ...(formik.values.guardDocument || []),
            ...uploadedDocs,
        ]);
    };

    const handleRemoveImage = (index: number) => {
        const updatedImages = [...formik.values.guardDocument];
        updatedImages.splice(index, 1);
        formik.setFieldValue("guardDocument", updatedImages);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, setFieldTouched, values } = formik;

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
                                {/* <div>
                                    <label htmlFor="mobile" className="block text-sm font-bold">{t("guard_module.mobile")}</label>
                                    <Input id="mobile" type="text" placeholder={t("guard_module.enter_mobile")} {...getFieldProps("mobile")} />
                                    <ErrorMessage name="mobile" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}

                                <div>
                                    <label htmlFor="number" className="block text-sm font-medium">
                                        {t("guard_module.mobile")}
                                    </label>
                                    <PhoneInput
                                        field={{
                                            name: "mobile",
                                            value: formik.values.mobile,
                                            onChange: (value: string) => setFieldValue("mobile", value),
                                            onBlur: () => setFieldTouched("mobile", true),
                                        }}
                                    />
                                    <ErrorMessage
                                        name="mobile"
                                        component="span"
                                        className="pt-1 text-red-600 text-sm"
                                    />
                                </div>

                                {/* Password */}
                                <div>
                                    <label htmlFor="password" className="block text-sm font-bold">{t("guard_module.password")}</label>
                                    <InputPassWord id="password" type="password" placeholder={t("guard_module.enter_password")} {...getFieldProps("password")} />
                                    <ErrorMessage name="password" component="span" className="pt-1 text-red-500 text-md" />
                                </div>

                                {/* Gender */}
                                {/* <div>
                                    <label htmlFor="gender" className="block text-sm font-bold">{t("guard_module.gender")}</label>
                                    <Input id="gender" type="text" placeholder={t("guard_module.enter_gender")} {...getFieldProps("gender")} />
                                    <ErrorMessage name="gender" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}


                                <div>
                                    <label htmlFor="gender" className="block text-sm font-medium">
                                        {t("guard_module.gender")}
                                    </label>

                                    <Select
                                        value={values.gender}
                                        onValueChange={(value) => {
                                            setFieldValue("gender", value);
                                        }}
                                    >
                                        <SelectTrigger className="input-class text-muted">
                                            <SelectValue placeholder={t("guard_module.select_gender")} />
                                        </SelectTrigger>

                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>{t("guard_module.select_gender")}</SelectLabel>

                                                <SelectItem value="Male">Male</SelectItem>
                                                <SelectItem value="Female">Female</SelectItem>
                                                <SelectItem value="Other">Other</SelectItem>
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>

                                    <ErrorMessage
                                        name="gender"
                                        component="span"
                                        className="text-red-600 text-sm"
                                    />
                                </div>


                                {/* Date of Birth */}
                                {/* <div>
                                    <label htmlFor="dateOfBirth" className="block text-sm font-bold">{t("guard_module.date_of_birth")}</label>
                                    <Input id="dateOfBirth" type="date" {...getFieldProps("dateOfBirth")} />
                                    <ErrorMessage name="dateOfBirth" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}


                                <div>
                                    <InputIcon
                                        name="dateOfBirth"
                                        type="date"
                                        value={formatDateForInput(values.dateOfBirth)} // format Date -> "YYYY-MM-DD"
                                        onChange={(e) => {
                                            const dateValue = e.target.value ? new Date(e.target.value) : null;
                                            setFieldValue("dateOfBirth", dateValue); // save as Date object
                                        }}
                                        onBlur={() => setFieldTouched("joinDate", true)}
                                        max={todayDate}
                                        prefixIcon={<Calendar className="text-primary" />}
                                        labelText={t("guard_module.date_of_birth")}
                                        placeholder="Enter the date"
                                        className="w-full"
                                    />

                                    <ErrorMessage
                                        name="dateOfBirth"
                                        component="div"
                                        className="text-red-500 text-sm mt-1"
                                    />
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
                                {/* <div>
                                    <label htmlFor="guardType" className="block text-sm font-bold">{t("guard_module.guard_type")}</label>
                                    <Input id="guardType" type="text" placeholder={t("guard_module.enter_guard")} {...getFieldProps("guardType")} />
                                    <ErrorMessage name="guardType" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}


                                <div>
                                    <label htmlFor="package" className="block text-sm font-medium">
                                        {t("guard_module.select_guard_type")}
                                    </label>
                                    <Select
                                        value={values.guardType}
                                        onValueChange={(value) => {
                                            console.log({ value });
                                            setFieldValue("guardType", value);
                                        }}
                                    >
                                        <SelectTrigger className="input-class text-muted">
                                            <SelectValue placeholder="Select Guard Type" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>{t("guard_module.select_guard_type")}</SelectLabel>
                                                {isLoading && <SelectItem value="loading">Loading...</SelectItem>}
                                                {guardTypeData?.data?.map((pkg: any) => (
                                                    <SelectItem key={pkg._id} value={pkg._id}>
                                                        {`${pkg.title}`}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>

                                    <ErrorMessage
                                        name="packageId"
                                        component="span"
                                        className="text-red-600 text-sm"
                                    />
                                </div>

                                {/* Join Date */}
                                {/* <div>
                                    <label htmlFor="joinDate" className="block text-sm font-bold">{t("guard_module.join_date")}</label>
                                    <Input id="joinDate" type="date" {...getFieldProps("joinDate")} />
                                    <ErrorMessage name="joinDate" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}
                                <div>
                                    <InputIcon
                                        name="joinDate"
                                        type="date"
                                        value={formatDateForInput(values.joinDate)} // format Date -> "YYYY-MM-DD"
                                        onChange={(e) => {
                                            const dateValue = e.target.value ? new Date(e.target.value) : null;
                                            setFieldValue("joinDate", dateValue); // save as Date object
                                        }}
                                        onBlur={() => setFieldTouched("joinDate", true)}
                                        min={todayDate}
                                        prefixIcon={<Calendar className="text-primary" />}
                                        labelText="Join Date"
                                        placeholder="Enter the date"
                                        className="w-full"
                                    />

                                    <ErrorMessage
                                        name="joinDate"
                                        component="div"
                                        className="text-red-500 text-sm mt-1"
                                    />
                                </div>


                                <div className="mb-4 col-span-2">
                                    <label className="text-sm font-semibold text-dark mb-2 block">
                                        Area and Number
                                    </label>
                                    <div className="relative">
                                        <Input
                                            id="address" // or use "areaNumber" if that is the correct field name in Formik
                                            name="address"
                                            disabled={locationFiledDisable}
                                            className="py-3.5 pe-12 text-sm bg-primary/10 border-border"
                                            placeholder="Enter Area and Number"
                                            {...formik.getFieldProps("address")}
                                        />
                                        <span className="absolute top-1/2 right-4 -translate-y-1/2">
                                            <LocateFixed
                                                className="w-6 h-6 text-primary cursor-pointer"
                                                onClick={handleFindLocation}
                                            />
                                        </span>
                                    </div>
                                    <ErrorMessage name="address">
                                        {(msg) => <p className="text-sm text-red-500 mt-1">{msg}</p>}
                                    </ErrorMessage>
                                </div>


                                <div>
                                    <label htmlFor="countryName" className="block text-sm font-medium">
                                        Country
                                    </label>
                                    <Select
                                        value={getFieldProps("countryId").value}
                                        onValueChange={(value) => {
                                            setFieldValue("countryId", value)
                                            setCountryId(value)
                                            setFieldValue("stateId", "")
                                            setFieldValue("cityId", "")
                                            setStateId(undefined)
                                        }}
                                    >
                                        <SelectTrigger className="input-class text-muted text-xs h-[32px]">
                                            <SelectValue placeholder="Select Country" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {countriesData?.map((country: any) => (
                                                <SelectItem key={country?._id} className="text-xs" value={country?._id}>
                                                    {country?.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="countryId" component="span" className="pt-1 text-red-600 text-sm" />
                                </div>

                                <div>
                                    <label htmlFor="stateName" className="block text-sm font-medium">
                                        State
                                    </label>
                                    <Select
                                        value={getFieldProps("stateId").value}
                                        onValueChange={(value) => {
                                            setFieldValue("stateId", value)
                                            setStateId(value)
                                            setFieldValue("cityId", "")
                                        }}
                                    >
                                        <SelectTrigger className="input-class text-muted text-xs h-[32px]">
                                            <SelectValue placeholder="Select State" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {statesData?.map((state: any) => (
                                                <SelectItem key={state?._id} className="text-xs" value={state?._id}>
                                                    {state?.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="stateId" component="span" className="pt-1 text-red-600 text-sm" />
                                </div>

                                <div>
                                    <label htmlFor="cityName" className="block text-sm font-medium">
                                        City
                                    </label>
                                    <Select value={getFieldProps("cityId").value} onValueChange={(value) => setFieldValue("cityId", value)}>
                                        <SelectTrigger className="input-class text-muted text-xs h-[32px]">
                                            <SelectValue placeholder="Select City" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {citiesData?.map((city: any) => (
                                                <SelectItem key={city?._id} className="text-xs" value={city?._id}>
                                                    {city?.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="cityId" component="span" className="pt-1 text-red-600 text-sm" />
                                </div>

                                {/* Address *
                                 <div>
                                    <label htmlFor="address" className="block text-sm font-bold">{t("guard_module.full_address")}</label>
                                    <Input id="address" type="text" placeholder={t("guard_module.enter_full_address")} {...getFieldProps("address")} />
                                    <ErrorMessage name="address" component="span" className="pt-1 text-red-500 text-md" />
                                 </div>

                                {/* Street */}
                                {/* <div>
                                    <label htmlFor="street" className="block text-sm font-bold">{t("guard_module.street")}</label>
                                    <Input id="street" type="text" placeholder={t("guard_module.enter_street_address")} {...getFieldProps("street")} />
                                    <ErrorMessage name="street" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}

                                {/* City */}
                                {/* <div>
                                    <label htmlFor="city" className="block text-sm font-bold">{t("guard_module.city")}</label>
                                    <Input id="city" type="text" placeholder={t("guard_module.enter_city")} {...getFieldProps("city")} />
                                    <ErrorMessage name="city" component="span" className="pt-1 text-red-500 text-md" />
                                </div>  */}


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

                                {/* File Upload */}
                                <div className="mt-4">
                                    <label className="block text-sm font-bold">Upload Images</label>
                                    <input type="file" accept="image/*" multiple onChange={handleFileChange} />

                                    <div className="flex flex-wrap mt-2 gap-2">
                                        {formik.values.guardDocument.map((file, idx) => (
                                            <div key={idx} className="relative w-24 h-24 border rounded overflow-hidden">
                                                <Image
                                                    src={file.path}
                                                    alt={`preview-${idx}`}
                                                    className="object-cover"
                                                    fill
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveImage(idx)}
                                                    className="absolute top-1 right-1 bg-white rounded-full p-1 shadow"
                                                >
                                                    <X className="w-4 h-4 text-red-600" />
                                                </button>
                                            </div>
                                        ))}


                                    </div>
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
