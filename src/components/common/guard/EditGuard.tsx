"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useMemo, useEffect } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Calendar, ChevronRight, Loader, Mail, X, ArrowLeft } from "lucide-react";
// import { roleValidationSchema } from "@/validation/validations";
import { useRouter, useSearchParams } from "next/navigation";
import { InputPassWord } from "@/components/ui/input-password";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { countriesList, stateList, citiesList, addGuardApi, getGuardByIdApi, editGuardApi, getGuardTypeList, UpdateGuardPayload } from "@/actions/authAction";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { useFieldArray, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { LocateFixed } from "lucide-react";
import GoogleMapModal from "@/modals/GoogleMapModal"
import Image from "next/image";
import PhoneInput from "@/components/ui/phone-input";
import { InputIcon } from "@/components/ui/input-icon";
import { useParams } from "next/navigation"
import { updateGuardValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { uploadMultipleFiles } from "@/helpers/uploadImageHelper";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;
import React, { useRef } from 'react';
import Loading from "../loader";
import { SingleDatePicker } from "@/components/ui/CustomDatePicker"
import moment from "moment"





type Permission = {
    _id: string;
    showName: string;
};

const formatDateForInput = (date: Date | null) => {
    if (!date) return "";
    return new Date(date).toISOString().split("T")[0];
};

const todayDate = new Date().toISOString().split("T")[0];

const EditGuard = ({ t }: { t: (key: string) => string }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const [countryId, setCountryId] = useState<any>()
    const [stateId, setStateId] = useState<any>()
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [locationFiledDisable, setLocationFiledDisable] = useState<boolean>(true);
    const [allLocationData, setAllLocationData] = useState<any>();
    const [guardDocument, setGuardDocument] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const guardId: any = searchParams.get("id");
    const updateGuardSchema = updateGuardValidationSchema(t);
    const [isDataLoaded, setIsDataLoaded] = useState(false)
    const [selectedImage, setSelectedImage] = useState<string | null>();
    const [uploadedImage, setUploadedImage] = useState("");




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


    const { data: guardData, isLoading: isGuardDetailLoading, } = useQuery(
        useMemo(() => ["get-guard-details", guardId], [guardId]),
        async () => {
            const response = await getGuardByIdApi(guardId);
            if (response?.status == 2) {
                handleApiError(response)
            }
            return response?.data
        },
        {
            enabled: !!guardId,
            refetchOnWindowFocus: false,
        },
    )

    useEffect(() => {
        if (guardData) {

            // Set dropdown IDs
            if (guardData.countryId) {
                setFieldValue("countryId", guardData.countryId)
                setCountryId(guardData.countryId)
            }

            // Enable location field if address exists
            if (guardData.fullAddress) {
                setLocationFiledDisable(false)
            }

            setIsDataLoaded(true)
        }
    }, [guardData])

    const handleFromDateChange = (date: Date | undefined) => {
        // Fix: Handle undefined/cleared dates properly
        const dateString = date ? moment(date).format("YYYY-MM-DD") : ""
        setFieldValue("dateOfBirth", dateString)
        setFieldError("dateOfBirth", "") // Clear error when date is selected or cleared
    }


    const handleJoinDateChange = (date: Date | undefined) => {
        // Fix: Handle undefined/cleared dates properly
        const dateString = date ? moment(date).format("YYYY-MM-DD") : ""
        setFieldValue("joinDate", dateString)
        setFieldError("joinDate", "") // Clear error when date is selected or cleared
    }
    // Separate effect for setting state when statesData loads

    const formik = useFormik({
        enableReinitialize: true,

        initialValues: {
            guardId: guardData?._id ?? "",
            name: guardData?.name ?? "",
            email: guardData?.email ?? "",
            mobile: guardData?.mobile ?? "",
            // password: "",
            gender: guardData?.guard?.gender ?? "",
            dateOfBirth: guardData?.guard?.dateOfBirth
                ? guardData.guard.dateOfBirth.split("T")[0]
                : "",
            height: guardData?.guard?.height ?? "",
            weight: guardData?.guard?.weight ?? "",
            // language: guardData?.guard?.language ?? "",
            guard: guardData?.guard ?? "", // <-- might not be needed, check your use case
            guardType: guardData?.guardType?._id ?? "",
            joinDate: guardData?.guard?.joinDate
                ? guardData.guard.joinDate.split("T")[0]
                : "",
            // street: guardData?.address?.street ?? "",
            city: guardData?.address?.city ?? "",
            state: guardData?.address?.state ?? "",
            country: guardData?.address?.country ?? "",
            // zipcode: guardData?.address?.zipCode ?? "",
            address: guardData?.address?.fullAddress ?? "",
            notes: guardData?.guard?.notes ?? "",
            guardDocument: guardData?.guardDocuments ?? [],
            removeDocument: guardData?.removeDocument || [],
            location: guardData?.location ?? { type: "Point", coordinates: [0, 0] },
            countryId: guardData?.countryId ?? "",
            stateId: guardData?.stateId ?? "",
            cityId: guardData?.cityId ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(updateGuardSchema),
        onSubmit: async (values) => {
            try {
                setBtnLoading(true);

                let uploadedFileObjects: any = [];

                // Filter new files - strictly ensure file is a File instance
                const newFiles = values.guardDocument.filter(
                    (item: any) => item.file && item.file instanceof File
                );

                const filesToUpload = newFiles.map((item: any) => item.file);
                console.log("filesToUpload",filesToUpload);

                if (filesToUpload.length > 0) {
                    try {
                        const uploadedFiles = await uploadMultipleFiles(filesToUpload, 'document');

                        const uploadedFileData = uploadedFiles.map((uploaded: any, index: number) => ({
                            name: filesToUpload[index].name,
                            size: filesToUpload[index].size,
                            type: filesToUpload[index].type,
                            path: uploaded.path,
                            thumbnail: null
                        }));

                        uploadedFileObjects = [...uploadedFileObjects, ...uploadedFileData];
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || 'Failed to upload files.');
                        setBtnLoading(false);
                        return;
                    }
                }

                // Keep the already uploaded files, only include valid ones with a path
                // const existingFiles = values.guardDocument
                //     .filter((item: any) => !item.file && item.path && typeof item.path === 'string')
                //     .map((file: any) => ({
                //         name: file.name,
                //         size: 0,  // or actual size if stored
                //         type: '',  // or actual type if stored
                //         path: file.path,
                //         thumbnail: null
                //     }));

                // const payload = {
                //     ...values,
                //     guardDocument: [...uploadedFileObjects]
                // };

                // console.log('Final payload:', payload);

                const { guard, ...restValues } = values;

                const payload: UpdateGuardPayload = {
                    ...values,
                    guardDocument: [...uploadedFileObjects],
                };
                await editGuard(payload);
            } catch (error) {
                console.log("error", error);
                setBtnLoading(false);
            }
        }


    })
    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, setFieldTouched, values, errors } = formik;


    useEffect(() => {
        if (guardData && statesData && guardData.stateId && !values.stateId) {
            setFieldValue("stateId", guardData.stateId)
            setStateId(guardData.stateId)
        }

    }, [statesData, guardData, values.stateId])

    // Separate effect for setting city when citiesData loads
    useEffect(() => {
        if (guardData && citiesData && guardData.cityId && !values.cityId) {
            setFieldValue("cityId", guardData.cityId)
        }
    }, [citiesData, guardData, values.cityId])




    const { mutateAsync: editGuard } = useMutation(
        async (data: UpdateGuardPayload) => {
            return await editGuardApi(data)
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError)
                } else {
                    toast.success("Guard updated successfully.")
                    router.push(`list`)
                    queryClient.invalidateQueries(["GuardList"])
                }
                setBtnLoading(false)
            },
            onError: (error) => {
                setBtnLoading(false)
            },
        },
    )

    const {
        data: guardTypeData,
        isFetching,
        isLoading: isGuardTypeLoading,
        refetch,
    } = useQuery(
        ["guardTypeList", currentPage, limit],
        async () => {
            const response = await getGuardTypeList({ page: currentPage, limit });
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response.data; // <- this might not be an array!
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );


    useEffect(() => {
        if (guardTypeData?.length > 0 && !values.guardType) {
            setFieldValue("guardType", guardTypeData[0]._id);
        }
    }, [guardTypeData, values.guardType, setFieldValue]);

   


    useEffect(() => {
        if (guardData?.guardDocuments && guardData.guardDocuments.length > 0) {
            const formattedImages = guardData.guardDocuments.map((doc: any) => {
                const imagePath = `${BASE_URL}/${doc.fileUrl}`;
                return {
                    path: imagePath,
                    name: doc.name,
                    _id: doc._id,
                };
            });

            formik.setFieldValue("guardDocument", formattedImages);
        }
    }, [guardData]);

    const getCountryName = (countryId: string) => {
        const country = countriesData?.find((c: any) => c._id === countryId)
        return country?.name || ""
    }

    // Helper function to find state name by ID
    const getStateName = (stateId: string) => {
        const state = statesData?.find((s: any) => s._id === stateId)
        return state?.name || ""
    }

    // Helper function to find city name by ID
    const getCityName = (cityId: string) => {
        const city = citiesData?.find((c: any) => c._id === cityId)
        return city?.name || ""
    }

    useEffect(() => {
        if (guardData) {
            const site = guardData

            // Handle address data structure
            const address = site.address || {}
            setFieldValue("address", address.fullAddress || "")
            // setFieldValue("street", address.street || "")
            setFieldValue("city", address.city || "")
            setFieldValue("state", address.state || "")
            setFieldValue("country", address.country || "")
            setFieldValue("gender", site.guard.gender || "")


            // }

            // Set dropdown IDs
            if (site.countryId) {
                setFieldValue("countryId", site.countryId)
                setCountryId(site.countryId)
            }
            if (guardData.stateId) {
                setFieldValue("stateId", guardData.stateId)
                setStateId(guardData.stateId)
            }
            if (guardData.cityId) {
                setFieldValue("cityId", guardData.cityId)
            }

            // Enable location field if address exists
            if (address.fullAddress) {
                setLocationFiledDisable(false)
            }

            setIsDataLoaded(true)
        }
    }, [guardData])


    // const handleClickLocationData = (data: any) => {
    //     if (data) {
    //         setAllLocationData(data)

    //         // Update form fields with the location data
    //         const locationDetails = data.locationDetails;
    //         const formattedAddress = data.formattedAdd;

    //         // Set the main address field
    //         setFieldValue("address", formattedAddress || "");

    //         // Set individual address components
    //         if (locationDetails) {
    //             setFieldValue("street", locationDetails.address1 || locationDetails.street || "");
    //             setFieldValue("city", locationDetails.city || locationDetails.locality || "");
    //             setFieldValue("state", locationDetails.state || "");
    //             setFieldValue("country", locationDetails.country || "");
    //             setFieldValue("zipcode", locationDetails.zipCode || "");

    //             // Auto-select corresponding country, state, and city from dropdowns
    //             autoSelectLocationDropdowns(locationDetails);
    //         }
    //         // Set coordinates
    //         if (data.markerPosition) {
    //             setFieldValue("coordinates", [data.markerPosition.lng, data.markerPosition.lat]);
    //         }
    //         setLocationFiledDisable(false)
    //     }
    // }

    // Auto select country, state, and city when selecting location
    // const autoSelectLocationDropdowns = async (locationDetails: any) => {
    //     try {
    //         // 1. Find and select country
    //         if (locationDetails.country && countriesData) {
    //             const matchedCountry = countriesData.find((country: any) =>
    //                 country.name.toLowerCase() === locationDetails.country.toLowerCase()
    //             );

    //             if (matchedCountry) {
    //                 setFieldValue("countryId", matchedCountry._id);
    //                 setCountryId(matchedCountry._id);

    //                 // Wait a bit for state data to load
    //                 setTimeout(async () => {
    //                     // 2. Find and select state
    //                     if (locationDetails.state) {
    //                         const stateResponse = await stateList(matchedCountry._id);
    //                         const statesData = stateResponse?.data;

    //                         if (statesData) {
    //                             const matchedState = statesData.find((state: any) =>
    //                                 state.name.toLowerCase() === locationDetails.state.toLowerCase()
    //                             );

    //                             if (matchedState) {
    //                                 setFieldValue("stateId", matchedState._id);
    //                                 setStateId(matchedState._id);

    //                                 // Wait a bit for city data to load
    //                                 setTimeout(async () => {
    //                                     // 3. Find and select city
    //                                     if (locationDetails.city || locationDetails.locality) {
    //                                         const cityResponse = await citiesList(matchedState._id);
    //                                         const citiesData = cityResponse?.data;

    //                                         if (citiesData) {
    //                                             const cityName = locationDetails.city || locationDetails.locality;
    //                                             const matchedCity = citiesData.find((city: any) =>
    //                                                 city.name.toLowerCase() === cityName.toLowerCase()
    //                                             );

    //                                             if (matchedCity) {
    //                                                 setFieldValue("cityId", matchedCity._id);
    //                                             }
    //                                         }
    //                                     }
    //                                 }, 500);
    //                             }
    //                         }
    //                     }
    //                 }, 500);
    //             }
    //         }
    //     } catch (error) {
    //         console.error("Error auto-selecting location dropdowns:", error);
    //     }
    // }

    // const handleFindLocation = () => {
    //     setIsModalOpen(true);
    // };


    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);

        const uploadedDocs = files.map((file: File) => ({
            file, // the actual File object for upload
            name: file.name,
            size: file.size,
            type: file.type,
            path: URL.createObjectURL(file), // preview only
            thumbnail: null,
        }));

        formik.setFieldValue('guardDocument', [
            ...(formik.values.guardDocument || []),
            ...uploadedDocs,
        ]);

        // Clear the input value so removed files don't remain
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };


    const handleRemoveImage = (removeIndex: number) => {
        const removedItem = formik.values.guardDocument[removeIndex];

        if (removedItem && removedItem._id) {
            // Append the _id of removed image to removeDocument array
            const updatedRemoveDocs = [...(formik.values.removeDocument || []), removedItem._id];
            formik.setFieldValue("removeDocument", updatedRemoveDocs);
        }

        // Remove from guardDocument array
        const updatedDocs = formik.values.guardDocument.filter(
            (_: any, i: number) => i !== removeIndex
        );

        formik.setFieldValue("guardDocument", updatedDocs);
    };


    return (
        <>
            {countryFetching || isGuardDetailLoading ? (
                <Loading />
            ) : (
                <Card className="mb-6">
                    <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                        {/* <CardTitle>{t("guard_module.edit_guard")}</CardTitle> */}
                        <div className="flex justify-end items-center gap-2">
                            <Button className={"ps-2"} size={"sm"} onClick={() => router.back()}>
                                <ArrowLeft className="me-1" /> {t("general_module.back")}
                            </Button>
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
                                            <label htmlFor="name" className="block text-sm">{t("guard_module.name")}</label>
                                            <Input id="name" type="text" placeholder={t("guard_module.enter_name")} {...getFieldProps("name")} />
                                            <ErrorMessage name="name" component="span" className="pt-1 text-red-500 text-md" />
                                        </div>

                                        {/* Email */}
                                        <div>
                                            <label htmlFor="email" className="block text-sm">{t("guard_module.email")}</label>
                                            <Input id="email" type="email" placeholder={t("guard_module.enter_email")} {...getFieldProps("email")} />
                                            <ErrorMessage name="email" component="span" className="pt-1 text-red-500 text-md" />
                                        </div>

                                        {/* Mobile */}
                                        <div>
                                            <label htmlFor="number" className="block text-sm font-medium">
                                                {t("guard_module.mobile")}
                                            </label>
                                            <PhoneInput
                                                field={{
                                                    name: "mobile",
                                                    value: values.mobile,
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
                                        {/* <div>
                                    <label htmlFor="password" className="block text-sm">{t("guard_module.password")}</label>
                                    <InputPassWord id="password" type="password" placeholder={t("guard_module.enter_password")} {...getFieldProps("password")} />
                                    <ErrorMessage name="password" component="span" className="pt-1 text-red-500 text-md" />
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

                                                        <SelectItem value="male">Male</SelectItem>
                                                        <SelectItem value="female">Female</SelectItem>
                                                        <SelectItem value="other">Other</SelectItem>
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>

                                            <ErrorMessage
                                                name="gender"
                                                component="span"
                                                className="text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            {/* <InputIcon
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
                                    /> */}

                                            <label htmlFor="fromDate" className="block text-sm font-medium mb-1">
                                                {t("guard_module.date_of_birth")}
                                            </label>
                                            <SingleDatePicker
                                                date={values.dateOfBirth ? new Date(values.dateOfBirth) : undefined}
                                                onDateChange={handleFromDateChange}
                                                placeholder="dd/mm/yyyy"
                                                // minDate={new Date(todayDate)}
                                                disabledFuture={true}
                                            />
                                            <ErrorMessage
                                                name="dateOfBirth"
                                                component="div"
                                                className="text-red-500 text-sm mt-1"
                                            />
                                        </div>

                                        {/* Height */}
                                        <div>
                                            <label htmlFor="height" className="block text-sm">{t("guard_module.height")}</label>
                                            <Input id="height" type="number" placeholder={t("guard_module.enter_height")} {...getFieldProps("height")} onChange={(e) => setFieldValue("height", e.target.value)} />
                                            <ErrorMessage name="height" component="span" className="pt-1 text-red-500 text-md" />
                                        </div>

                                        {/* Weight */}
                                        <div>
                                            <label htmlFor="weight" className="block text-sm">{t("guard_module.weight")}</label>
                                            <Input id="weight" type="number" placeholder={t("guard_module.enter_weight")} {...getFieldProps("weight")} onChange={(e) => setFieldValue("weight", e.target.value)} />
                                            <ErrorMessage name="weight" component="span" className="pt-1 text-red-500 text-md" />
                                        </div>

                                        {/* Language */}
                                        {/* <div>
                                    <label htmlFor="language" className="block text-sm">{t("guard_module.language")}</label>
                                    <Input id="language" type="text" placeholder={t("guard_module.enter_language")} {...getFieldProps("language")} />
                                    <ErrorMessage name="language" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}

                                        <div>
                                            <label htmlFor="guardType" className="block text-sm font-medium">
                                                {t("guard_module.select_guard_type")}
                                            </label>
                                            <Select
                                                value={values.guardType}
                                                onValueChange={(value) => setFieldValue("guardType", value)}
                                            >
                                                <SelectTrigger className="input-class text-muted">
                                                    <SelectValue placeholder="Select Guard Type">
                                                        {Array.isArray(guardTypeData)
                                                            ? guardTypeData.find((g: any) => g._id === values.guardType)?.title
                                                            : "Select Guard Type"}
                                                    </SelectValue>
                                                </SelectTrigger>

                                                <SelectContent>
                                                    <SelectGroup>
                                                        <SelectLabel>{t("guard_module.select_guard_type")}</SelectLabel>

                                                        {isGuardTypeLoading && (
                                                            <SelectItem value="loading">Loading...</SelectItem>
                                                        )}

                                                        {Array.isArray(guardTypeData) &&
                                                            guardTypeData.map((pkg: any) => (
                                                                <SelectItem key={pkg._id} value={pkg._id}>
                                                                    {pkg.title}
                                                                </SelectItem>
                                                            ))}
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>

                                        </div>

                                        <div>
                                            {/* <InputIcon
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
                                            /> */}

                                            <label htmlFor="package" className="block text-md">
                                                {t("guard_module.join_date")}
                                            </label>
                                            <SingleDatePicker
                                                date={values.joinDate ? new Date(values.joinDate) : undefined}
                                                onDateChange={handleJoinDateChange}
                                                placeholder="dd/mm/yyyy"
                                                // disabled={shouldDisableFields}
                                                minDate={new Date(todayDate)}
                                                disabled={true}
                                            />

                                            <ErrorMessage
                                                name="joinDate"
                                                component="div"
                                                className="text-red-500 text-sm mt-1"
                                            />
                                        </div>


                                        {/* Location */}
                                        <div>
                                            <label className="block text-md font-medium mb-2">Location</label>
                                            <div className="relative">
                                                <InputIcon
                                                    id="address"
                                                    type="text"
                                                    placeholder="Enter Area and Number"
                                                    {...getFieldProps("address")}
                                                // disabled={locationFiledDisable}
                                                />
                                                {/* <span className="absolute top-1/2 right-4 -translate-y-1/2">
                                            <LocateFixed
                                                className="w-6 h-6 text-primary cursor-pointer"
                                                onClick={handleFindLocation}
                                            />
                                        </span> */}
                                            </div>
                                            <ErrorMessage name="address" component="p" className="text-red-600 text-md mt-1" />
                                        </div>


                                        {/* Country */}
                                        <div>
                                            <label className="block text-md font-medium mb-2">{t("site.country")}</label>
                                            <Select
                                                value={getFieldProps("countryId").value}
                                                onValueChange={(value) => {
                                                    setFieldValue("countryId", value)
                                                    setFieldTouched("countryId", false);
                                                    setFieldValue("country", getCountryName(value)) // Set country name
                                                    setCountryId(value)
                                                    setFieldValue("stateId", "")
                                                    setFieldValue("state", "") // Clear state name
                                                    setFieldValue("cityId", "")
                                                    setFieldValue("city", "") // Clear city name
                                                    setStateId(undefined)
                                                }}
                                            >
                                                <SelectTrigger className="input-class h-10 text-md">
                                                    <SelectValue placeholder={t("site.select_country")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {countriesData?.map((country: any) => (
                                                        <SelectItem key={country._id} value={country._id} className="text-md">
                                                            {country.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage name="countryId" component="p" className="text-red-600 text-md mt-1" />
                                        </div>

                                        {/* State */}
                                        <div>
                                            <label className="block text-md font-medium mb-2">{t("site.state")}</label>
                                            <Select
                                                value={getFieldProps("stateId").value}
                                                onValueChange={(value) => {
                                                    setFieldValue("stateId", value)
                                                    setFieldValue("state", getStateName(value)) // Set state name
                                                    setStateId(value)
                                                    setFieldValue("cityId", "")
                                                    setFieldValue("city", "") // Clear city name
                                                }}
                                                disabled={!countryId || stateFetching}
                                            >
                                                <SelectTrigger className="input-class h-10 text-md">
                                                    <SelectValue placeholder={t("site.select_state")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {statesData?.map((state: any) => (
                                                        <SelectItem key={state._id} value={state._id} className="text-md">
                                                            {state.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage name="stateId" component="p" className="text-red-600 text-md mt-1" />
                                        </div>

                                        {/* City */}
                                        <div>
                                            <label className="block text-md font-medium mb-2">{t("site.city")}</label>
                                            <Select
                                                value={getFieldProps("cityId").value}
                                                onValueChange={(value) => {
                                                    setFieldValue("cityId", value)
                                                    setFieldValue("city", getCityName(value)) // Set city name
                                                }}
                                                disabled={!stateId || cityFetching}
                                            >
                                                <SelectTrigger className="input-class h-10 text-md">
                                                    <SelectValue placeholder={t("site.select_city")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {citiesData?.map((city: any) => (
                                                        <SelectItem key={city._id} value={city._id} className="text-md">
                                                            {city.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage name="cityId" component="p" className="text-red-600 text-md mt-1" />
                                        </div>

                                        {/* Zipcode */}
                                        {/* <div>
                                    <label htmlFor="zipcode" className="block text-sm">{t("guard_module.zipcode")}</label>
                                    <Input id="zipcode" type="text" placeholder={t("guard_module.enter_zipcode")} {...getFieldProps("zipcode")} />
                                    <ErrorMessage name="zipcode" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}

                                        {/* Notes */}
                                        <div>
                                            <label htmlFor="notes" className="block text-sm">{t("guard_module.notes")}</label>
                                            <Input id="notes" type="text" placeholder={t("guard_module.enter_notes")} {...getFieldProps("notes")} />
                                            <ErrorMessage name="notes" component="span" className="pt-1 text-red-500 text-md" />
                                        </div>

                                        {/* File Upload */}
                                        <div className="mt-4">
                                            <label className="block text-sm">Upload Images</label>
                                            <input type="file" accept="image/*" multiple onChange={handleFileChange} />

                                            <div className="flex flex-wrap mt-2 gap-2">
                                                {formik.values.guardDocument.map((file: any, idx: any) => (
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
                                    <div className="p-0 xl:p-0 flex items-center justify-end">
                                        <Button type="submit" disabled={btnLoading} className="min-w-28">
                                            {btnLoading ? <Loader /> : "Update"}
                                        </Button>
                                    </div>
                                </form>

                            </FormikProvider>
                        </div>

                    </CardContent>
                    {/* <GoogleMapModal
                open={isModalOpen}
                close={() => setIsModalOpen(false)}
                handleClickLocationData={handleClickLocationData}
                locationData={allLocationData}
                isDisable={false}
            /> */}
                </Card >
            )}
        </>
    );
};

export default EditGuard;
