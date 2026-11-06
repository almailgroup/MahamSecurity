"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useRef, useEffect, useMemo } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQueryClient, useQuery } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { addNewsApi, editNewsApi } from "@/actions/newsAction";
import { newsValidationSchema } from "@/validation/validations";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup } from "@/components/ui/select";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { generateThumbnailForUploadedPath } from "@/helpers/s3ThumbnailHelper";
import { deleteImageS3Bucket } from "@/aws/fileUpload";
import FileUploader from "@/components/ui/FileUploader";
import { IncidentReportFormDocuments } from "@/components/common/incident-report/incidentReportDocuments";
import dynamic from "next/dynamic";
import "react-quill/dist/quill.snow.css";
import { cn } from "@/lib/utils";
import { roleTemplateList } from "@/actions/roleAction";
import { MultiSelect } from "@/components/ui/multi-select";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";

const ReactQuill = dynamic(() => import("react-quill"), { ssr: false });

// ─── Types ────────────────────────────────────────────────────────────────────

type LangKey = "en" | "hi" | "ar" | "ur";

const LANG_TABS: { key: LangKey; label: string; fullLabel: string }[] = [
    { key: "en", label: "EN", fullLabel: "English" },
    { key: "hi", label: "HI", fullLabel: "Hindi" },
    { key: "ar", label: "AR", fullLabel: "Arabic" },
    { key: "ur", label: "UR", fullLabel: "Urdu" },
];

const SOURCE_TYPES = [
    { label: "Company", value: "company" },
    { label: "Site Management", value: "site_management" },
    { label: "Site Supervisor", value: "site_supervisor" },
    { label: "Employee", value: "guard" },
];

interface NewsData {
    _id: string;
    title: any;
    description: any;
    targetType?: string | number;
    siteId?: string | { _id: string };
    guardId?: string | { _id: string };
    roleId?: string | { _id: string };
    document?: any[];
    roleCode?: string;
    roleCodes?: string[];
    roleIds?: string[];
    targetOwner?: boolean;
    isAll?: number | boolean;
}

interface Props {
    open: boolean;
    close: () => void;
    editData: NewsData | null;
    t: (key: string) => string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const normalizeExistingDoc = (doc: any) => {
    const fileUrl = doc.fileUrl || doc.url || "";
    const resolvedPath = doc.path?.startsWith("http") ? doc.path : fileUrl || "";
    return {
        _id: doc._id,
        name: doc.name || "",
        size: doc.size || doc.fileSize || 0,
        type: doc.type || doc.fileType || "",
        path: resolvedPath,
        fileUrl: fileUrl,
        thumbnail: doc.thumbnail || null,
    };
};

const resolveMultiLang = (val: any): Record<LangKey, string> => {
    if (val && typeof val === "object" && !Array.isArray(val)) {
        return { en: val.en ?? "", hi: val.hi ?? "", ar: val.ar ?? "", ur: val.ur ?? "" };
    }
    return { en: typeof val === "string" ? val : "", hi: "", ar: "", ur: "" };
};

// ─── Language Tab Component ────────────────────────────────────────────────────

const LangTabBar = ({
    active,
    onChange,
    errors,
}: {
    active: LangKey;
    onChange: (lang: LangKey) => void;
    errors?: Record<string, string>;
}) => (
    <div className="flex gap-1 mb-2">
        {LANG_TABS.map(({ key, label, fullLabel }) => {
            const hasError = !!(errors?.[key]);
            return (
                <button
                    key={key}
                    type="button"
                    title={fullLabel}
                    onClick={() => onChange(key)}
                    className={cn(
                        "px-3 py-1 text-xs font-medium rounded-md border transition-colors",
                        active === key
                            ? "bg-primary text-white border-primary shadow-sm dark:text-white"
                            : "bg-background text-muted-foreground border-input hover:border-primary hover:text-primary",
                        hasError && active !== key && "border-red-500"
                    )}
                >
                    {label}
                    {hasError && <span className="ml-0.5 text-red-500">*</span>}
                </button>
            );
        })}
    </div>
);

// ─── Main Modal ───────────────────────────────────────────────────────────────

const NewsModal: FC<Props> = ({ open, close, editData, t }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const [activeTitleLang, setActiveTitleLang] = useState<LangKey>("en");
    const [activeDescLang, setActiveDescLang] = useState<LangKey>("en");

    const pendingDeletionsRef = useRef<string[]>([]);
    const newlyUploadedFilesRef = useRef<string[]>([]);

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const isAdmin = [UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData.userType);

    useEffect(() => {
        if (!open) {
            pendingDeletionsRef.current = [];
            newlyUploadedFilesRef.current = [];
            setActiveTitleLang("en");
            setActiveDescLang("en");
        }
    }, [open]);

    const schema = useMemo(() => newsValidationSchema(t, { isAdmin }), [t, isAdmin]);

    const { data: rolesResponse } = useQuery(
        ["all-roles", isAdmin],
        async () => {
            const response = await roleTemplateList();
            if (response?.status === 2) return [];
            return response?.data || [];
        },
        { enabled: open, refetchOnWindowFocus: false }
    );
    const roles = rolesResponse || [];

    const { mutateAsync: addNews } = useMutation(
        async (data: any) => await addNewsApi(data),
        {
            onSuccess: (data: any) => {
                if (data?.status == 2) {
                    handleApiError(data, setFieldError);
                    const nested = data?.error?.error ?? data?.error;
                    const messages =
                        nested && typeof nested === "object"
                            ? Object.values(nested).filter((msg): msg is string => typeof msg === "string")
                            : typeof nested === "string"
                              ? [nested]
                              : [];
                    toast.error(messages[0] || data?.message || t("common.something_went_wrong") || "Something went wrong");
                } else {
                    toast.success(data?.message);
                    handleClose();
                    queryClient.invalidateQueries(["news-create-list"]);
                }
                setBtnLoading(false);
            },
            onError: () => {
                toast.error(t("common.something_went_wrong") || "Something went wrong");
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: editNewsData } = useMutation(
        async (data: any) => {
            const { newsId, ...rest } = data;
            return await editNewsApi({ _id: newsId, ...rest });
        },
        {
            onSuccess: (data: any) => {
                if (data?.status == 2) {
                    handleApiError(data, setFieldError);
                    const nested = data?.error?.error ?? data?.error;
                    const messages =
                        nested && typeof nested === "object"
                            ? Object.values(nested).filter((msg): msg is string => typeof msg === "string")
                            : typeof nested === "string"
                              ? [nested]
                              : [];
                    toast.error(messages[0] || data?.message || t("common.something_went_wrong") || "Something went wrong");
                } else {
                    toast.success(data?.message);
                    handleClose();
                    queryClient.invalidateQueries(["news-create-list"]);
                }
                setBtnLoading(false);
            },
            onError: () => {
                toast.error(t("common.something_went_wrong") || "Something went wrong");
                setBtnLoading(false);
            },
        }
    );

    const reverseTargetTypeMap: Record<number, string> = {
        [UserType.COMPANY]: "company",
        [UserType.SITE_MANAGEMENT]: "site_management",
        [UserType.SITE_SUPERVISOR]: "site_supervisor",
        [UserType.GUARD]: "guard",
    };

    const resolveTargetType = (val: any): string => {
        if (typeof val === "string") {
            if (val === "site") return "site_management";
            if (["company", "site_management", "site_supervisor", "guard"].includes(val)) return val;
        }
        if (typeof val === "number") return reverseTargetTypeMap[val] || "";
        return "";
    };

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            newsId: editData?._id ?? "",
            title: resolveMultiLang(editData?.title),
            description: resolveMultiLang(editData?.description),
            targetType: resolveTargetType(editData?.targetType),
            siteId: (editData?.siteId as any)?._id ?? editData?.siteId ?? "",
            guardId: (editData?.guardId as any)?._id ?? editData?.guardId ?? "",
            targetOwner: (() => {
                if (!editData) return false;
                if (typeof editData.targetOwner === "boolean") return editData.targetOwner;
                return false;
            })(),
            roleIds: (() => {
                if (!editData) return [] as string[];
                if (editData.isAll == 1 || editData.isAll === (true as any)) return ["all"];
                if ((editData as any).roleCodes?.includes?.("all")) return ["all"];
                if ((editData as any).roleCodes?.length > 0 && roles.length > 0) {
                    return (editData as any).roleCodes
                        .map((code: string) => {
                            const role = roles.find((r: any) => r.roleCode === code || r.roleName === code);
                            return role?._id;
                        })
                        .filter(Boolean) as string[];
                }
                if (editData.roleCode && roles.length > 0) {
                    const role = roles.find((r: any) => r.roleCode === editData.roleCode || r.roleName === editData.roleCode);
                    return role?._id ? [role._id] : [];
                }
                if (editData.roleId) return [(editData.roleId as any)?._id ?? editData.roleId];
                return [] as string[];
            })(),
            document: editData?.document ? editData.document.map(normalizeExistingDoc) : [] as any[],
        },
        validateOnBlur: false,
        validateOnChange: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                const existingDocs = values.document.filter((item: any) => !(item.file instanceof File));
                const newFiles = values.document
                    .filter((item: any) => item.file instanceof File)
                    .map((item: any) => item.file);

                let uploadedFileObjects: any[] = [];
                if (newFiles.length > 0) {
                    try {
                        const uploadedFiles = await uploadS3File(newFiles, "document");
                        uploadedFileObjects = await Promise.all(
                            uploadedFiles.map(async (uploaded: any, index: number) => {
                                newlyUploadedFilesRef.current.push(uploaded.path);
                                const thumbnail = await generateThumbnailForUploadedPath(
                                    newFiles[index],
                                    uploaded.path
                                );
                                return {
                                    name: newFiles[index].name,
                                    type: newFiles[index].type,
                                    fileUrl: uploaded.path,
                                    url: uploaded.path,
                                    path: uploaded.path,
                                    size: String(newFiles[index].size),
                                    thumbnail: thumbnail || "",
                                };
                            })
                        );
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || t("common.failed_to_upload"));
                        setBtnLoading(false);
                        return;
                    }
                }

                const allDocuments = [
                    ...existingDocs.map((d: any) => ({
                        _id: d._id,
                        name: d.name,
                        type: d.type,
                        fileUrl: d.fileUrl || d.url,
                        url: d.url || d.fileUrl,
                        path: d.fileUrl || d.url || d.path,
                        size: String(d.size ?? ""),
                        thumbnail: d.thumbnail || "",
                    })),
                    ...uploadedFileObjects,
                ];

                const isAllSelected = values.roleIds.includes("all");
                const selectedRoleIds = isAllSelected
                    ? []
                    : values.roleIds.filter((id: string) => id !== "all");
                const selectedRoleCodes = isAllSelected
                    ? ["all"]
                    : selectedRoleIds.map((id: string) => {
                        const role = roles.find((r: any) => String(r._id) === String(id));
                        return role?.roleCode || role?.roleName || role?.defaultName;
                    }).filter(Boolean);

                const targetTypeMap: Record<string, number> = {
                    company: UserType.COMPANY,
                    site_management: UserType.SITE_MANAGEMENT,
                    site_supervisor: UserType.SITE_SUPERVISOR,
                    site: UserType.SITE_MANAGEMENT,
                    guard: UserType.GUARD,
                };

                const isCompanyTarget = values.targetType === "company";

                const payload = {
                    title: {
                        en: values.title.en.trim(),
                        hi: values.title.hi?.trim() ?? "",
                        ar: values.title.ar?.trim() ?? "",
                        ur: values.title.ur?.trim() ?? "",
                    },
                    description: {
                        en: values.description.en.trim(),
                        hi: values.description.hi?.trim() ?? "",
                        ar: values.description.ar?.trim() ?? "",
                        ur: values.description.ur?.trim() ?? "",
                    },
                    targetType: targetTypeMap[values.targetType],
                    targetOwner: isCompanyTarget && isAdmin ? values.targetOwner : undefined,
                    roleIds: isCompanyTarget && selectedRoleIds.length > 0 ? selectedRoleIds : undefined,
                    roleCodes: isCompanyTarget
                        ? (isAllSelected ? ["all"] : selectedRoleCodes.length > 0 ? selectedRoleCodes : undefined)
                        : undefined,
                    isAll: isCompanyTarget && isAllSelected ? 1 : undefined,
                    document: allDocuments,
                };

                if (editData) {
                    await editNewsData({ newsId: values.newsId, ...payload });
                } else {
                    await addNews(payload);
                }

                if (pendingDeletionsRef.current.length > 0) {
                    await Promise.all(
                        pendingDeletionsRef.current.map(async (fileKey) => {
                            try { await deleteImageS3Bucket({ fileKey }); }
                            catch (e) { console.error("Failed to delete from S3:", e); }
                        })
                    );
                    pendingDeletionsRef.current = [];
                }
                newlyUploadedFilesRef.current = [];
            } catch (error) {
                console.error(error);
                setBtnLoading(false);
            }
        },
    });

    // Roles load async — once loaded, resolve & inject roleIds into formik for edit mode
    useEffect(() => {
        if (!editData || roles.length === 0) return;

        // isAll flag
        if (editData.isAll == 1 || editData.isAll === (true as any)) {
            formik.setFieldValue("roleIds", ["all"]);
            return;
        }
        // roleCodes array
        const roleCodes = (editData as any).roleCodes as string[] | undefined;
        if (roleCodes?.includes?.("all")) {
            formik.setFieldValue("roleIds", ["all"]);
            return;
        }
        if (roleCodes?.length) {
            const ids = roleCodes
                .map((code) => {
                    const role = roles.find((r: any) => r.roleCode === code || r.roleName === code);
                    return role?._id;
                })
                .filter(Boolean) as string[];
            if (ids.length) { formik.setFieldValue("roleIds", ids); return; }
        }
        // single roleCode
        if (editData.roleCode) {
            const role = roles.find((r: any) => r.roleCode === editData.roleCode || r.roleName === editData.roleCode);
            if (role?._id) { formik.setFieldValue("roleIds", [role._id]); return; }
        }
        // roleId
        if (editData.roleId) {
            const id = (editData.roleId as any)?._id ?? editData.roleId;
            formik.setFieldValue("roleIds", [id]);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [roles]);

    const handleClose = () => { close(); resetForm(); setBtnLoading(false); };
    const { handleSubmit, resetForm, setFieldError, values, setFieldValue } = formik;

    const handleFileChange = (files: File[]) => {
        if (files.length === 0) return;
        const selectedFiles = formik.values.document || [];
        const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];
        if (files.length + selectedFiles.length > 5) { toast.error(t("leave.max_file_limit")); return; }
        if (files.some((f) => !allowedTypes.includes(f.type))) { toast.error(t("guard_module.invalid_file_type")); return; }
        if (files.some((f) => f.size > 5 * 1024 * 1024)) { toast.error(t("common.file_too_large")); return; }
        const newFiles = files.map((file) => ({
            file, name: file.name, size: file.size, type: file.type,
            path: URL.createObjectURL(file),
        }));
        formik.setFieldValue("document", [...selectedFiles, ...newFiles]);
    };

    const handleRemoveImage = (index: number) => {
        const updatedFiles = [...(formik.values.document || [])];
        const removedFile = updatedFiles.splice(index, 1)[0];
        if (removedFile && !removedFile.file && removedFile.fileUrl) {
            pendingDeletionsRef.current.push(removedFile.fileUrl);
            if (removedFile.thumbnail) {
                pendingDeletionsRef.current.push(removedFile.thumbnail);
            }
        }
        formik.setFieldValue("document", updatedFiles);
    };

    useHeadlessDialogEscapeClose(open, handleClose);

    const isCompany = values.targetType === "company";

    return (
        <Dialog open={open} onOpenChange={(value) => { if (!value) handleClose(); }}>
            <DialogContent className="sm:max-w-[500px] max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0">
                <DialogHeader className="px-6 pt-5 pb-4 border-b border-border flex-shrink-0">
                    <DialogTitle>
                        {editData ? t("news.edit_news") : t("news.add_news")}
                    </DialogTitle>
                </DialogHeader>
                <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
                            <div className="px-6 pt-5 pb-4 space-y-4 overflow-y-auto flex-1 custom-scrollbar">
                                {/* Source */}
                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        {t("news.source")} <span className="text-red-600">*</span>
                                    </label>
                                    <Select
                                        disabled={Boolean(editData)}
                                        value={values.targetType}
                                        onValueChange={(val) => {
                                            setFieldValue("targetType", val, false);
                                            setFieldValue("roleId", "", false);
                                            setFieldValue("roleIds", [], false);
                                            setFieldValue("targetOwner", false, false);
                                            formik.setErrors({});
                                        }}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder={t("news.select_source")} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                {SOURCE_TYPES.map((opt) => (
                                                    <SelectItem key={opt.value} value={opt.value}>
                                                        {t(`news.target_${opt.value}`) || opt.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="targetType" component="span" className="pt-1 text-red-600 text-sm" />
                                </div>

                                {/* Company target audience - only for company */}
                                {isCompany && (
                                    <div className="space-y-4">
                                        {isAdmin && (
                                            <>
                                                <div className="flex items-center gap-2">
                                                    <Checkbox
                                                        id="news-target-owner"
                                                        disabled={Boolean(editData)}
                                                        checked={values.targetOwner}
                                                        onCheckedChange={(checked) => {
                                                            setFieldValue("targetOwner", checked === true, false);
                                                            formik.setErrors({});
                                                        }}
                                                    />
                                                    <label
                                                        htmlFor="news-target-owner"
                                                        className={`text-sm font-medium ${editData ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
                                                    >
                                                        {t("news.send_to_company_owner")}
                                                    </label>
                                                </div>
                                                <ErrorMessage name="targetOwner" component="span" className="pt-1 text-red-600 text-sm block" />
                                            </>
                                        )}
                                        <div>
                                            <label className="block text-sm font-medium mb-2">
                                                {t("news.select_company_roles")}
                                            </label>
                                            <MultiSelect
                                                disabled={Boolean(editData)}
                                                options={[
                                                    { _id: "all", title: t("news.all") || "All" },
                                                    ...roles
                                                        .map((role: any) => ({
                                                            _id: String(role._id),
                                                            title: role.roleName || role.defaultName || role.roleCode || "",
                                                        }))
                                                        .filter((role: { title: string }) => role.title),
                                                ]}
                                                value={values.roleIds}
                                                onChange={(val) => {
                                                    if (val.includes("all") && !values.roleIds.includes("all")) {
                                                        setFieldValue("roleIds", ["all"], false);
                                                    } else if (val.includes("all") && val.length > 1) {
                                                        setFieldValue("roleIds", val.filter((v: string) => v !== "all"), false);
                                                    } else {
                                                        setFieldValue("roleIds", val, false);
                                                    }
                                                    formik.setErrors({});
                                                }}
                                                placeholder={t("news.select_company_roles")}
                                            />
                                            <ErrorMessage name="roleIds" component="span" className="pt-1 text-red-600 text-sm block" />
                                        </div>
                                    </div>
                                )}

                                {/* Title - 4 language tabs */}
                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        {t("news.title")} <span className="text-red-600">*</span>
                                        <span className="text-xs text-muted-foreground font-normal ml-1">
                                            ({t("news.all_languages_required") || "All languages required"})
                                        </span>
                                    </label>
                                    <LangTabBar
                                        active={activeTitleLang}
                                        onChange={setActiveTitleLang}
                                        errors={formik.errors.title as any}
                                    />
                                    {LANG_TABS.map(({ key, fullLabel }) => (
                                        <div key={key} className={activeTitleLang === key ? "block" : "hidden"}>
                                            <Input
                                                type="text"
                                                maxLength={100}
                                                placeholder={`${t("news.enter_title")} (${fullLabel})`}
                                                value={values.title[key] ?? ""}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setFieldValue(`title.${key}`, val, false);
                                                    const trimmed = val.trim();
                                                    if (trimmed.length > 0 && trimmed.length < 5) {
                                                        formik.setFieldError(`title.${key}`, t(`news.title_min_${key}`) || "Title must be at least 5 characters");
                                                    } else {
                                                        formik.setFieldError(`title.${key}`, undefined);
                                                    }
                                                }}
                                                dir={key === "ar" || key === "ur" ? "rtl" : "ltr"}
                                            />
                                            {(formik.errors.title as any)?.[key] && (
                                                <span className="pt-1 text-red-600 text-sm block">
                                                    {(formik.errors.title as any)[key]}
                                                </span>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {/* Description - 4 language tabs */}
                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        {t("news.description")} <span className="text-red-600">*</span>
                                        <span className="text-xs text-muted-foreground font-normal ml-1">
                                            ({t("news.all_languages_required") || "All languages required"})
                                        </span>
                                    </label>
                                    <LangTabBar
                                        active={activeDescLang}
                                        onChange={setActiveDescLang}
                                        errors={formik.errors.description as any}
                                    />
                                    {LANG_TABS.map(({ key, fullLabel }) => (
                                        <div key={key} className={activeDescLang === key ? "block" : "hidden"}>
                                            <ReactQuill
                                                theme="snow"
                                                value={values.description[key] ?? ""}
                                                onChange={(val) => {
                                                    setFieldValue(`description.${key}`, val, false);
                                                    const plainText = val.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
                                                    if (plainText.length > 0 && plainText.length < 15) {
                                                        formik.setFieldError(`description.${key}`, t(`news.description_min_${key}`) || "Description must be at least 15 characters");
                                                    } else {
                                                        formik.setFieldError(`description.${key}`, undefined);
                                                    }
                                                }}
                                                placeholder={`${t("news.enter_description")} (${fullLabel})`}
                                                className={`[&_.ql-editor]:min-h-[120px] ${key === "ar" || key === "ur" ? "[&_.ql-editor]:text-right" : ""}`}
                                            />
                                            {(formik.errors.description as any)?.[key] && (
                                                <span className="pt-1 text-red-600 text-sm block">
                                                    {(formik.errors.description as any)[key]}
                                                </span>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {/* Documents */}
                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        {t("incident_report.documents_attachments")}
                                    </label>
                                    <div className={cn(formik.values.document.length > 0 && "border rounded-md")}>
                                        <FileUploader
                                            onChange={handleFileChange}
                                            multiple
                                            maxFiles={5}
                                            accept={{
                                                "image/png": [".png"],
                                                "image/jpeg": [".jpg", ".jpeg"],
                                                "image/webp": [".webp"],
                                                "application/pdf": [".pdf"],
                                            }}
                                            className={cn("my-custom", formik.values.document.length > 0 && "border-none")}
                                            selectedFiles={formik.values.document}
                                            selectFileText={t("common.select_image")}
                                            selectedFilesText={t("common.image_selected")}
                                            fileTypeText={t("common.supported_guard_file_types")}
                                        />
                                        <IncidentReportFormDocuments
                                            documents={formik.values.document}
                                            onRemove={handleRemoveImage}
                                            t={t}
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="shrink-0 border-t bg-white dark:bg-background px-6 py-4">
                                <Button
                                    type="button"
                                    disabled={btnLoading}
                                    className="w-full"
                                    onClick={async () => {
                                        const errors = await formik.validateForm();
                                        formik.setTouched({
                                            title: { en: true, hi: true, ar: true, ur: true },
                                            description: { en: true, hi: true, ar: true, ur: true },
                                            targetType: true,
                                            siteId: true,
                                            guardId: true,
                                            roleIds: true,
                                            ...(isAdmin ? { targetOwner: true } : {}),
                                        } as any);

                                        if (Object.keys(errors).length > 0) {
                                            // Auto-switch to first language tab with title error
                                            const titleErrors = (errors as any).title;
                                            if (titleErrors) {
                                                const firstTitleLang = LANG_TABS.find(({ key }) => titleErrors[key]);
                                                if (firstTitleLang) setActiveTitleLang(firstTitleLang.key);
                                            }
                                            // Auto-switch to first language tab with description error
                                            const descErrors = (errors as any).description;
                                            if (descErrors) {
                                                const firstDescLang = LANG_TABS.find(({ key }) => descErrors[key]);
                                                if (firstDescLang) setActiveDescLang(firstDescLang.key);
                                            }
                                            return;
                                        }

                                        formik.handleSubmit();
                                    }}
                                >
                                    {btnLoading ? (
                                        <><Loader className="w-4 h-4 animate-spin mr-2" />{editData ? t("common.update") : t("common.save")}</>
                                    ) : editData ? t("common.update") : t("common.save")}
                                </Button>
                            </div>
                        </form>
                    </FormikProvider>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default NewsModal;
