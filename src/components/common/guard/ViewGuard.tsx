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
import { User, Phone, MapPin, Globe, FileText, Users, Ruler, Weight } from 'lucide-react';




type Permission = {
    _id: string;
    showName: string;
};

interface City {
    _id: string;
    name: string;
}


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
    const searchParams = useSearchParams();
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
        // validate: createZodValidator(updateGuardSchema),
        onSubmit: async (values) => {
            try {
                setBtnLoading(true);

                let uploadedFileObjects: any = [];

                // Filter new files - strictly ensure file is a File instance
                const newFiles = values.guardDocument.filter(
                    (item: any) => item.file && item.file instanceof File
                );

                const filesToUpload = newFiles.map((item: any) => item.file);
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
    const FormField = ({ icon: Icon, label, value, className = "" }: {
        icon?: React.ComponentType<{ className?: string }>;
        label: string;
        value: string | undefined;
        className?: string;
    }) => (
        <div className={`bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all duration-200 ${className}`}>
            <div className="flex items-center gap-3 mb-3">
                {Icon && <Icon className="w-5 h-5 text-blue-600" />}
                <label className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                    {label}
                </label>
            </div>
            <p className="text-gray-900 font-medium text-lg leading-relaxed">
                {value || <span className="text-gray-400 italic">Not specified</span>}
            </p>
        </div>
    );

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
                                        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-6">
                                            <div className="max-w-6xl mx-auto">
                                                {/* Header */}
                                                <div className="text-center mb-8">
                                                    <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-4">
                                                        <Users className="w-8 h-8 text-white" />
                                                    </div>
                                                    <h1 className="text-3xl font-bold text-gray-900 mb-2">Guard Profile</h1>
                                                    <p className="text-gray-600">Comprehensive guard information and details</p>
                                                </div>

                                                {/* Main Content */}
                                                <div className="grid gap-6">
                                                    {/* Personal Information Section */}
                                                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                                                        <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4">
                                                            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                                <User className="w-5 h-5" />
                                                                Personal Information
                                                            </h2>
                                                        </div>
                                                        <div className="p-6">
                                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                                                <FormField
                                                                    icon={User}
                                                                    label={t("guard_module.name")}
                                                                    value={getFieldProps("name").value}
                                                                />
                                                                <FormField
                                                                    icon={Mail}
                                                                    label={t("guard_module.email")}
                                                                    value={getFieldProps("email").value}
                                                                />
                                                                <FormField
                                                                    icon={Phone}
                                                                    label={t("guard_module.mobile")}
                                                                    value={getFieldProps("mobile").value}
                                                                />
                                                                <FormField
                                                                    icon={Users}
                                                                    label={t("guard_module.gender")}
                                                                    value={getFieldProps("gender").value}
                                                                />
                                                                <FormField
                                                                    icon={Calendar}
                                                                    label={t("guard_module.date_of_birth")}
                                                                    value={getFieldProps("dateOfBirth").value}
                                                                />
                                                                <FormField
                                                                    icon={Calendar}
                                                                    label={t("guard_module.join_date")}
                                                                    value={getFieldProps("joinDate").value}
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Physical Details Section */}
                                                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                                                        <div className="bg-gradient-to-r from-green-600 to-green-700 px-6 py-4">
                                                            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                                <Ruler className="w-5 h-5" />
                                                                Physical Details
                                                            </h2>
                                                        </div>
                                                        <div className="p-6">
                                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                                <FormField
                                                                    icon={Ruler}
                                                                    label={t("guard_module.height")}
                                                                    value={getFieldProps("height").value}
                                                                />
                                                                <FormField
                                                                    icon={Weight}
                                                                    label={t("guard_module.weight")}
                                                                    value={getFieldProps("weight").value}
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Professional Information Section */}
                                                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                                                        <div className="bg-gradient-to-r from-purple-600 to-purple-700 px-6 py-4">
                                                            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                                <Users className="w-5 h-5" />
                                                                Professional Information
                                                            </h2>
                                                        </div>
                                                        <div className="p-6">
                                                            <FormField
                                                                icon={Users}
                                                                label={t("guard_module.guard_type")}
                                                                // value={getFieldProps("guardType").value}
                                                                value={guardTypeData?.find((guard: any) => guard._id === getFieldProps("guardType").value)?.title}

                                                                className="max-w-md"
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* Location Information Section */}
                                                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                                                        <div className="bg-gradient-to-r from-orange-600 to-orange-700 px-6 py-4">
                                                            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                                <MapPin className="w-5 h-5" />
                                                                Location Information
                                                            </h2>
                                                        </div>
                                                        <div className="p-6">
                                                            <div className="grid gap-6">
                                                                <FormField
                                                                    icon={MapPin}
                                                                    label={t("guard_module.location")}
                                                                    value={getFieldProps("address").value}
                                                                />
                                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                                    <FormField
                                                                        icon={Globe}
                                                                        label={t("guard_module.country")}
                                                                        value={countriesData?.find((country: any) => country._id === getFieldProps("countryId").value)?.name}
                                                                    />
                                                                    <FormField
                                                                        icon={MapPin}
                                                                        label={t("site.state")}
                                                                        value={statesData?.find((state: any) => state._id === getFieldProps("stateId").value)?.name}
                                                                    />
                                                                    <FormField
                                                                        icon={MapPin}
                                                                        label={t("site.city")}
                                                                        value={citiesData?.find((city: any) => city._id === getFieldProps("cityId").value)?.name}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Additional Notes Section */}
                                                    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                                                        <div className="bg-gradient-to-r from-gray-600 to-gray-700 px-6 py-4">
                                                            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                                <FileText className="w-5 h-5" />
                                                                Additional Notes
                                                            </h2>
                                                        </div>
                                                        <div className="p-6">
                                                            <div className="bg-gray-50 rounded-xl p-6 border border-gray-100">
                                                                <label className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
                                                                    <FileText className="w-4 h-4" />
                                                                    {t("guard_module.notes")}
                                                                </label>
                                                                <p className="text-gray-900 leading-relaxed text-base">
                                                                    {getFieldProps("notes").value || <span className="text-gray-400 italic">No additional notes provided</span>}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* File Upload */}
                                        <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                                            <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 px-6 py-4">
                                                <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                    Guard Documents & Images
                                                </h2>
                                            </div>
                                            <div className="p-6">
                                                {getFieldProps("guardDocument").value && getFieldProps("guardDocument").value.length > 0 ? (
                                                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
                                                        {getFieldProps("guardDocument").value.map((file:any, idx:any) => (
                                                            <div key={idx} className="group relative">
                                                                <div className="aspect-square bg-gray-100 rounded-xl overflow-hidden border-2 border-gray-200 hover:border-indigo-300 transition-all duration-200 shadow-sm hover:shadow-md">
                                                                    <img
                                                                        src={file.path}
                                                                        alt={`Guard document ${idx + 1}`}
                                                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                                                        onError={(e) => {
                                                                            e.currentTarget.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23f3f4f6'/%3E%3Ctext x='50' y='50' font-family='Arial' font-size='12' fill='%23666' text-anchor='middle' dy='0.3em'%3EImage%3C/text%3E%3C/svg%3E";
                                                                        }}
                                                                    />
                                                                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 flex items-center justify-center">
                                                                        <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                                                            <div className="bg-white rounded-full p-2 shadow-lg">
                                                                                <Image className="w-4 h-4 text-gray-600" />
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className="mt-2 text-center">
                                                                    <p className="text-xs text-gray-500 font-medium">Document {idx + 1}</p>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <div className="text-center py-12">
                                                        <div className="inline-flex items-center justify-center w-16 h-16 bg-gray-100 rounded-full mb-4">
                                                            <Image className="w-8 h-8 text-gray-400" />
                                                        </div>
                                                        <p className="text-gray-500 text-lg font-medium mb-2">No Images Available</p>
                                                        <p className="text-gray-400 text-sm">No documents or images have been uploaded for this guard.</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                    </div>
                                    {/* Submit Button */}
                                    {/* <div className="p-0 xl:p-0 flex items-center justify-end">
                                        <Button type="submit" disabled={btnLoading} className="min-w-28">
                                            {btnLoading ? <Loader /> : "Update"}
                                        </Button>
                                    </div> */}
                                </form>

                            </FormikProvider>
                        </div >

                    </CardContent >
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
