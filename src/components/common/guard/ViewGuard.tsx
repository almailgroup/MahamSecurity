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
import ImagePreviewModal from "../ImagePreviewModal"


const ViewGuard = ({ t }: { t: (key: string) => string }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();

    const [limit, setLimit] = useState(10);
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const guardId: any = searchParams.get("id");
    const updateGuardSchema = updateGuardValidationSchema(t);
    const [isDataLoaded, setIsDataLoaded] = useState(false)
    const [selectedImage, setSelectedImage] = useState<string | null>();
    const [uploadedImage, setUploadedImage] = useState("");
    const [imagePreviewModal, setImagePreviewModal] = useState(false)
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("")




    type GuardDoc = {
        name: string;
        size: number;
        type: string;
        path: string;
        thumbnail: string | null;
    };


    // country list
    // Handle image preview
    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl)
        setImagePreviewModal(true)
    }

    // Handle image modal close
    const handleImageModalClose = () => {
        setImagePreviewLink("")
        setImagePreviewModal(false)
    }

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
        <div className={`bg-white dark:bg-secondary rounded-xl p-6 shadow-sm border border-gray-100 dark:border-gray-500 hover:shadow-md transition-all duration-200 ${className}`}>
            <div className="flex items-center gap-3 mb-3">
                {Icon && <Icon className="w-5 h-5 text-blue-600" />}
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                    {label}
                </label>
            </div>
            <p className="font-medium text-lg leading-relaxed">
                {value || <span className="text-gray-400 italic">Not specified</span>}
            </p>
        </div>
    );

    // Check if guard documents exist and have items
    const hasGuardDocuments = guardData?.guardDocuments && Array.isArray(guardData.guardDocuments) && guardData.guardDocuments.length > 0;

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
                                <div className="min-h-screen bg-background dark:bg-secondary/80 p-6 rounded-xl">
                                    <div className="max-w-6xl mx-auto">
                                        {/* Header */}
                                        <div className="text-center mb-8">
                                            <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-4">
                                                {guardData?.profileImage ? (
                                                    <img
                                                        src={`${BASE_URL || 'your-base-url'}/${guardData.profileImage}`}
                                                        alt="Guard Profile"
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <Users className="w-8 h-8 text-white" />
                                                )}
                                            </div>
                                            <h1 className="text-3xl font-bold mb-2">{t('guard_module.guard_profile')}</h1>
                                            <p className="text-gray-500">{t('guard_module.guard_info')}</p>
                                        </div>

                                        {/* Main Content */}
                                        <div className="grid gap-6">
                                            {/* Personal Information Section */}
                                            <div className="bg-white dark:bg-card rounded-2xl shadow-lg border border-gray-200 dark:border-gray-600 overflow-hidden">
                                                <div className="bg-gradient-to-r from-blue-600/80 to-blue-700/20 px-6 py-4">
                                                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                        <User className="w-5 h-5" />
                                                        {t('guard_module.guard_personal__info')}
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
                                            <div className="bg-white dark:bg-card rounded-2xl shadow-lg border border-gray-200 dark:border-gray-600 overflow-hidden">
                                                <div className="bg-gradient-to-r from-green-600/80 to-green-700/20 px-6 py-4">
                                                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                        <Ruler className="w-5 h-5" />
                                                        {t('guard_module.physical_detail')}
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
                                            <div className="bg-white dark:bg-card rounded-2xl shadow-lg border border-gray-200 dark:border-gray-600 overflow-hidden">
                                                <div className="bg-gradient-to-r from-purple-600/80 to-purple-700/20 px-6 py-4">
                                                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                        <Users className="w-5 h-5" />
                                                        {t('guard_module.guard_professional_info')}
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
                                            <div className="bg-white dark:bg-card rounded-2xl shadow-lg border border-gray-200 dark:border-gray-600 overflow-hidden">
                                                <div className="bg-gradient-to-r from-orange-600/80 to-orange-700/20 px-6 py-4">
                                                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                        <MapPin className="w-5 h-5" />
                                                        {t('guard_module.guard_location_info')}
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
                                                                label={t("guard_module.country")}
                                                                value={

                                                                    guardData?.country?.name
                                                                }
                                                            />

                                                            <FormField
                                                                icon={MapPin}
                                                                label={t("guard_module.state")}
                                                                value={
                                                                    guardData?.state?.name
                                                                }
                                                            />

                                                            <FormField
                                                                icon={MapPin}
                                                                label={t("guard_module.city")}
                                                                value={
                                                                    guardData?.city?.name
                                                                }
                                                            />

                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Additional Notes Section */}
                                            <div className="bg-white dark:bg-card rounded-2xl shadow-lg border border-gray-200 dark:border-gray-600 overflow-hidden">
                                                <div className="bg-gradient-to-r from-gray-600/80 to-gray-700/20 px-6 py-4">
                                                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                        <FileText className="w-5 h-5" />
                                                        {t("guard_module.addtional_notes")}
                                                    </h2>
                                                </div>
                                                <div className="p-6">
                                                    <div className="bg-gray-50 dark:bg-secondary rounded-xl p-6 border border-gray-100 dark:border-gray-500">
                                                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide mb-3 flex items-center gap-2">
                                                            <FileText className="w-4 h-4" />
                                                            {t("guard_module.notes")}
                                                        </label>
                                                        <p className="leading-relaxed text-base">
                                                            {guardData?.guard?.notes || <span className="text-gray-400 italic">{t("guard_module.no_addtional_notes")}
                                                            </span>}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Guard Documents/Images Section - Only show if documents exist */}
                                            {hasGuardDocuments && (
                                                <div className="bg-white dark:bg-card rounded-2xl shadow-lg border border-gray-200 dark:border-gray-600 overflow-hidden">
                                                    <div className="bg-gradient-to-r from-indigo-600/80 to-indigo-700/20 px-6 py-4">
                                                        <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                                            {t("guard_module.guard_doc_images")}
                                                        </h2>
                                                    </div>
                                                    <div className="p-6">
                                                        <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 gap-2">
                                                            {guardData.guardDocuments.map((file: any, idx: number) => {
                                                                const fileUrl = `${BASE_URL}/${file.fileUrl}`;
                                                                const isImage = /\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(file.fileUrl);
                                                                const isPdfOrDoc = /\.(pdf|doc|docx)$/i.test(file.fileUrl);

                                                                const handleClick = () => {
                                                                    if (isImage) {
                                                                        handleClickImage(fileUrl);
                                                                    } else if (isPdfOrDoc) {
                                                                        window.open(fileUrl, '_blank');
                                                                    }
                                                                };

                                                                return (
                                                                    <div key={idx} className="group relative cursor-pointer">
                                                                        <div
                                                                            className="aspect-square bg-gray-50 rounded-xl border-2 border-gray-300 hover:border-indigo-500 transition-colors duration-300 shadow-sm hover:shadow-lg overflow-hidden flex items-center justify-center"
                                                                            onClick={handleClick}
                                                                        >
                                                                            {isImage ? (
                                                                                <img
                                                                                    src={fileUrl}
                                                                                    alt={`Guard document ${idx + 1}`}
                                                                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                                                    onError={(e) => {
                                                                                        e.currentTarget.src =
                                                                                            "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23f3f4f6'/%3E%3Ctext x='50' y='50' font-family='Arial' font-size='12' fill='%23666' text-anchor='middle' dy='0.3em'%3EImage%3C/text%3E%3C/svg%3E";
                                                                                    }}
                                                                                />
                                                                            ) : (
                                                                                <div className="flex flex-col items-center justify-center text-gray-500 px-2 text-center select-none">
                                                                                    <div className="mb-1">
                                                                                        {isPdfOrDoc ? (
                                                                                            // Eye Icon for PDF/DOC files
                                                                                            <svg
                                                                                                xmlns="http://www.w3.org/2000/svg"
                                                                                                className="h-10 w-10 text-indigo-500"
                                                                                                fill="none"
                                                                                                viewBox="0 0 24 24"
                                                                                                stroke="currentColor"
                                                                                            >
                                                                                                <path
                                                                                                    strokeLinecap="round"
                                                                                                    strokeLinejoin="round"
                                                                                                    strokeWidth={2}
                                                                                                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                                                                                />
                                                                                                <path
                                                                                                    strokeLinecap="round"
                                                                                                    strokeLinejoin="round"
                                                                                                    strokeWidth={2}
                                                                                                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                                                                                                />
                                                                                            </svg>
                                                                                        ) : (
                                                                                            // Default Document Icon for other files
                                                                                            <svg
                                                                                                xmlns="http://www.w3.org/2000/svg"
                                                                                                className="h-10 w-10 text-blue-500"
                                                                                                fill="none"
                                                                                                viewBox="0 0 24 24"
                                                                                                stroke="currentColor"
                                                                                            >
                                                                                                <path
                                                                                                    strokeLinecap="round"
                                                                                                    strokeLinejoin="round"
                                                                                                    strokeWidth={2}
                                                                                                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                                                                                />
                                                                                            </svg>
                                                                                        )}
                                                                                    </div>
                                                                                    <span className="text-sm font-semibold">
                                                                                        {isPdfOrDoc ? "View Document" : "DOC File"}
                                                                                    </span>
                                                                                    <span className="text-xs text-gray-400 break-all">{file.fileName || `Document ${idx + 1}`}</span>
                                                                                </div>
                                                                            )}

                                                                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition duration-300 flex items-center justify-center">
                                                                                <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                                                    <div className="bg-white rounded-full p-2 shadow-lg">
                                                                                        <svg
                                                                                            xmlns="http://www.w3.org/2000/svg"
                                                                                            className="h-5 w-5 text-gray-600"
                                                                                            fill="none"
                                                                                            viewBox="0 0 24 24"
                                                                                            stroke="currentColor"
                                                                                        >
                                                                                            <path
                                                                                                strokeLinecap="round"
                                                                                                strokeLinejoin="round"
                                                                                                strokeWidth={2}
                                                                                                d="M15 10l4.553-2.276A2 2 0 0122 9.618v4.764a2 2 0 01-2.447 1.894L15 14M4 6h16M4 18h7"
                                                                                            />
                                                                                        </svg>
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        </div>

                                                                        <p className="mt-2 text-center text-xs text-gray-500 font-semibold select-none">
                                                                            {t("guard_module.document")} {idx + 1}
                                                                        </p>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        {imagePreviewModal && (
                            <ImagePreviewModal
                                modalOpen={imagePreviewModal}
                                modelClose={handleImageModalClose}
                                imagePreview={imagePreviewLink}
                            />
                        )}
                    </CardContent>
                </Card >
            )}
        </>
    );
};

export default ViewGuard;