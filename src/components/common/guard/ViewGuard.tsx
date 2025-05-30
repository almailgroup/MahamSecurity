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
            {isGuardDetailLoading ? (
                <Loading />
            ) : (
                <Card className="mb-6">
                    <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                        <div className="flex justify-end items-center gap-2">
                            <Button className={"ps-2"} size={"sm"} onClick={() => router.back()}>
                                <ArrowLeft className="me-1" /> {t("general_module.back")}
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                        <div className="dialog-body">
                            <div className="space-y-4 px-6 py-4">
                                {/* Two fields per row */}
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
                                                            value={guardData?.name}
                                                        />
                                                        <FormField
                                                            icon={Mail}
                                                            label={t("guard_module.email")}
                                                            value={guardData?.email}
                                                        />
                                                        <FormField
                                                            icon={Phone}
                                                            label={t("guard_module.mobile")}
                                                            value={guardData?.mobile}
                                                        />
                                                        <FormField
                                                            icon={Users}
                                                            label={t("guard_module.gender")}
                                                            value={guardData?.guard?.gender}
                                                        />
                                                        <FormField
                                                            icon={Calendar}
                                                            label={t("guard_module.date_of_birth")}
                                                            value={guardData?.guard?.dateOfBirth ? new Date(guardData.guard.dateOfBirth).toLocaleDateString('en-GB') : ''}
                                                        />
                                                        <FormField
                                                            icon={Calendar}
                                                            label={t("guard_module.join_date")}
                                                            value={guardData?.guard?.joinDate ? new Date(guardData.guard.joinDate).toLocaleDateString('en-GB') : ''}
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
                                                            value={guardData?.guard?.height}
                                                        />
                                                        <FormField
                                                            icon={Weight}
                                                            label={t("guard_module.weight")}
                                                            value={guardData?.guard?.weight}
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
                                                        label={t("guard_module.select_guard_type")}
                                                        value={guardData?.guardType?.title}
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
                                                            value={
                                                                guardData?.address?.fullAddress ||
                                                                `${guardData?.city || ""}, ${guardData?.state || ""}, ${guardData?.country || ""}`
                                                            }
                                                        />

                                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                            <FormField
                                                                icon={Globe}
                                                                label="Country"
                                                                value={

                                                                    guardData?.country?.name
                                                                }
                                                            />

                                                            <FormField
                                                                icon={MapPin}
                                                                label="State"
                                                                value={
                                                                    guardData?.state?.name
                                                                }
                                                            />

                                                            <FormField
                                                                icon={MapPin}
                                                                label="City"
                                                                value={
                                                                    guardData?.city?.name
                                                                }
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
                                                            {guardData?.guard?.notes || <span className="text-gray-400 italic">No additional notes provided</span>}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Guard Documents/Images Section */}
                                            <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                                                <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 px-6 py-4">
                                                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                        Guard Documents & Images
                                                    </h2>
                                                </div>
                                                <div className="p-6">
                                                    {guardData?.guardDocuments && guardData.guardDocuments.length > 0 ? (
                                                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
                                                            {guardData.guardDocuments.map((file: any, idx: any) => (
                                                                <div key={idx} className="group relative">
                                                                    <div className="aspect-square bg-gray-100 rounded-xl overflow-hidden border-2 border-gray-200 hover:border-indigo-300 transition-all duration-200 shadow-sm hover:shadow-md">
                                                                        <img
                                                                            src={`${BASE_URL}/${file.fileUrl}`}
                                                                            alt={`Guard document ${idx + 1}`}
                                                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                                                            onError={(e) => {
                                                                                e.currentTarget.src =
                                                                                    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23f3f4f6'/%3E%3Ctext x='50' y='50' font-family='Arial' font-size='12' fill='%23666' text-anchor='middle' dy='0.3em'%3EImage%3C/text%3E%3C/svg%3E";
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
                                    </div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}
        </>
    );
};

export default EditGuard;
