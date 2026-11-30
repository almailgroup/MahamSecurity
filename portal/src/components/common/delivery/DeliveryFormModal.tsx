"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "react-query";
import moment from "moment-timezone";
import { toast } from "react-toastify";
import { FileText, X } from "lucide-react";
import IconPdf from "@/components/icons/IconPdf";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import FileUploader from "@/components/ui/FileUploader";
import ErrorMessage from "@/components/common/ErrorMessage";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { mapUploadedDocumentsWithThumbnails } from "@/helpers/s3ThumbnailHelper";
import { createDelivery, listDeliveryTypes } from "@/actions/deliveryAction";
import { DeliveryFile } from "@/actions/deliveryTypes";
import { formatPickerDateAsYmd, formatTimezoneListLabel, getTimezoneTodayLocalDate } from "@/helpers/timezoneHelper";
import { SingleDatePicker } from "@/components/ui/CustomDatePicker";
import { deliveryErrorMessage } from "./deliveryLabels";
import { getLocalizedText } from "@/utils/multiLangUtils";

type DeliveryFormModalProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    t: (key: string) => string;
    showExpectedTime?: boolean;
    companyTimezone?: string;
    lng?: string;
    onSaved: () => void;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const companyZone = (timezone?: string) =>
    timezone && moment.tz.zone(timezone) ? timezone : "UTC";

const FILE_ACCEPT = {
    "image/png": [".png"],
    "image/jpeg": [".jpg", ".jpeg"],
    "image/webp": [".webp"],
    "application/pdf": [".pdf"],
    "application/msword": [".doc"],
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
};

const ALLOWED_DELIVERY_EXT = /\.(png|jpe?g|webp|pdf|docx?)$/i;
const ALLOWED_DELIVERY_MIME = new Set([
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

type SelectedDeliveryFile = {
    file: File;
    preview?: string;
};

const isAllowedDeliveryFile = (file: File) =>
    ALLOWED_DELIVERY_MIME.has(file.type) || ALLOWED_DELIVERY_EXT.test(file.name);

const isImageFile = (file: File) =>
    ["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type) ||
    /\.(png|jpe?g|webp)$/i.test(file.name);

const isPdfFile = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);

export default function DeliveryFormModal({
    open,
    onOpenChange,
    t,
    showExpectedTime,
    companyTimezone,
    lng,
    onSaved,
}: DeliveryFormModalProps) {
    const zone = companyZone(companyTimezone);
    const [kind, setKind] = useState("");
    const [comment, setComment] = useState("");
    const [expectedDate, setExpectedDate] = useState("");
    const [expectedTime, setExpectedTime] = useState("");
    const [files, setFiles] = useState<SelectedDeliveryFile[]>([]);
    const filesRef = useRef<SelectedDeliveryFile[]>([]);
    filesRef.current = files;
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<{
        comment?: string;
        attachment?: string;
        date?: string;
        time?: string;
        kind?: string;
    }>({});

    const { data: typeResponse, isFetching: typesLoading } = useQuery(
        ["deliveryTypesActive", open],
        async () => listDeliveryTypes({ isActive: 1, limit: 200 }),
        { enabled: open, refetchOnWindowFocus: false }
    );
    const types = useMemo(
        () => (typeResponse?.status === 2 ? [] : typeResponse?.data || []) as { _id: string; title: unknown }[],
        [typeResponse]
    );

    const dropFiles = () => {
        filesRef.current.forEach((item) => {
            if (item.preview) URL.revokeObjectURL(item.preview);
        });
        filesRef.current = [];
        setFiles([]);
    };

    useEffect(() => {
        if (!open) return;
        setKind("");
        setComment("");
        setExpectedDate("");
        setExpectedTime("");
        dropFiles();
        setErrors({});
    }, [open]);

    const reset = () => {
        setKind("");
        setComment("");
        setExpectedDate("");
        setExpectedTime("");
        dropFiles();
        setErrors({});
    };

    const close = () => {
        reset();
        onOpenChange(false);
    };

    const submit = async () => {
        const next: {
            comment?: string;
            attachment?: string;
            date?: string;
            time?: string;
            kind?: string;
        } = {};
        if (!kind) next.kind = t("delivery.type_required");
        if (!comment.trim()) next.comment = t("delivery.comment_required");
        if (!files.length) next.attachment = t("delivery.attachment_required");
        const expectedMoment =
            expectedDate && expectedTime
                ? moment.tz(`${expectedDate} ${expectedTime}`, "YYYY-MM-DD HH:mm", true, zone)
                : null;
        if (showExpectedTime && !expectedDate) next.date = t("delivery.expected_date_required");
        if (showExpectedTime && !expectedTime) next.time = t("delivery.expected_clock_required");
        if (expectedMoment && !expectedMoment.isValid()) next.date = t("delivery.expected_date_required");
        else if (expectedMoment && expectedMoment.isBefore(moment.tz(zone))) next.time = t("delivery.expected_past");
        if (next.comment || next.attachment || next.date || next.time || next.kind) {
            setErrors(next);
            return;
        }
        setErrors({});
        setSaving(true);
        try {
            const selected = files.map((item) => item.file);
            let documents: DeliveryFile[] = [];
            if (selected.length) {
                const uploaded = await uploadS3File(selected, "document");
                const uploadedList = Array.isArray(uploaded) ? uploaded : [];
                const withThumbs = await mapUploadedDocumentsWithThumbnails(selected, uploadedList);
                documents = withThumbs.map((doc) => ({
                    name: doc.name,
                    type: doc.type,
                    fileUrl: doc.path,
                    size: String(doc.size || ""),
                    thumbnail: doc.thumbnail || "",
                }));
            }
            const expectedAt = expectedMoment?.isValid() ? expectedMoment.toISOString() : null;
            const payload = {
                deliveryType: kind,
                comment: comment.trim(),
                expectedAt,
                documents,
            };
            const response = await createDelivery(payload);
            if (response?.status === 2) {
                toast.error(deliveryErrorMessage(response, t("delivery.failed")));
                return;
            }
            toast.success(response?.message || t("delivery.saved"));
            reset();
            onOpenChange(false);
            onSaved();
        } catch (error: any) {
            toast.error(error?.message || t("delivery.failed"));
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
            <DialogContent className="max-w-lg overflow-hidden">
                <DialogHeader>
                    <DialogTitle>{t("delivery.create")}</DialogTitle>
                </DialogHeader>
                <div className="dialog-body max-h-[70vh] overflow-y-auto">
                    <div className="space-y-4 px-6 pb-4 pt-5">
                        <div>
                            <Label className="mb-1.5 block">
                                {t("delivery.kind")}
                                <span className="text-red-500 ms-1">*</span>
                            </Label>
                            <Select
                                value={kind || undefined}
                                onValueChange={(value) => {
                                    setKind(value);
                                    setErrors((current) => ({ ...current, kind: undefined }));
                                }}
                                disabled={saving || typesLoading || !types.length}
                            >
                                <SelectTrigger className={`w-full ${errors.kind ? "border-red-500" : ""}`}>
                                    <SelectValue placeholder={t("delivery.select_type")} />
                                </SelectTrigger>
                                <SelectContent>
                                    {types.map((type) => (
                                        <SelectItem key={type._id} value={type._id}>
                                            {getLocalizedText(type.title, lng)}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <ErrorMessage errorData={errors.kind} />
                        </div>
                        {showExpectedTime && (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="min-w-0">
                                    <Label className="mb-1.5 block" htmlFor="delivery-expected-date">
                                        {t("delivery.expected_time")}
                                        <span className="text-red-500 ms-1">*</span>
                                    </Label>
                                    <SingleDatePicker
                                        date={expectedDate || undefined}
                                        onDateChange={(date) => {
                                            setExpectedDate(date ? formatPickerDateAsYmd(date) ?? "" : "");
                                            setErrors((current) => ({ ...current, date: undefined }));
                                        }}
                                        placeholder={t("date_time_picker.placeholder")}
                                        disabled={saving}
                                        minDate={getTimezoneTodayLocalDate(zone)}
                                        today={getTimezoneTodayLocalDate(zone)}
                                        className={errors.date ? "border-red-500" : ""}
                                    />
                                    <ErrorMessage errorData={errors.date} />
                                </div>
                                <div className="min-w-0">
                                    <Label className="mb-1.5 block" htmlFor="delivery-expected-clock">
                                        {t("delivery.expected_clock")}
                                        <span className="text-red-500 ms-1">*</span>
                                    </Label>
                                    <Input
                                        id="delivery-expected-clock"
                                        type="time"
                                        groupClassName="w-full"
                                        value={expectedTime}
                                        onChange={(event) => {
                                            setExpectedTime(event.target.value);
                                            setErrors((current) => ({ ...current, time: undefined, date: undefined }));
                                        }}
                                        className={`dark:[color-scheme:dark] ${errors.time ? "border-red-500" : ""}`}
                                        error={errors.time}
                                    />
                                </div>
                            </div>
                        )}
                        {showExpectedTime && (
                            <p className="!mt-2 text-xs text-muted-foreground">
                                {t("delivery.company_time")}: {formatTimezoneListLabel(zone)}
                            </p>
                        )}
                        <div>
                            <Label className="mb-1.5 block" htmlFor="delivery-comment">
                                {t("delivery.comment")}
                                <span className="text-red-500 ms-1">*</span>
                            </Label>
                            <Textarea
                                id="delivery-comment"
                                value={comment}
                                rows={4}
                                maxLength={2000}
                                className={`w-full resize-none ${errors.comment ? "border-red-500" : ""}`}
                                onChange={(event) => {
                                    setComment(event.target.value);
                                    if (event.target.value.trim()) {
                                        setErrors((current) => ({ ...current, comment: undefined }));
                                    }
                                }}
                            />
                            <ErrorMessage errorData={errors.comment} />
                        </div>
                        <div>
                            <Label className="mb-1.5 block">
                                {t("delivery.upload_document")}
                                <span className="text-red-500 ms-1">*</span>
                            </Label>
                            <FileUploader
                                multiple
                                maxFiles={5}
                                maxSize={MAX_FILE_SIZE}
                                accept={FILE_ACCEPT}
                                selectedFiles={files.map((item) => item.file)}
                                onReject={(rejections) => {
                                    const codes = rejections.flatMap((item) => item.errors.map((error) => error.code));
                                    if (codes.includes("file-too-large")) toast.error(t("delivery.file_too_large"));
                                    else if (codes.includes("too-many-files")) toast.error(t("delivery.too_many_files"));
                                    else toast.error(t("delivery.file_type_invalid"));
                                }}
                                onChange={(incoming) => {
                                    const valid = incoming.filter(isAllowedDeliveryFile);
                                    if (valid.length < incoming.length) {
                                        toast.error(t("delivery.file_type_invalid"));
                                    }
                                    const room = Math.max(0, 5 - files.length);
                                    const added = valid.slice(0, room).map((file) => ({
                                        file,
                                        preview: isImageFile(file) ? URL.createObjectURL(file) : undefined,
                                    }));
                                    if (!added.length) return;
                                    const next = [...files, ...added];
                                    setFiles(next);
                                    setErrors((current) => ({ ...current, attachment: undefined }));
                                }}
                                selectFileText={t("common.select_file")}
                                fileTypeText="PNG, JPG, PDF, DOC"
                                disabled={saving || files.length >= 5}
                                className={errors.attachment ? "border-red-500" : ""}
                            />
                            <ErrorMessage errorData={errors.attachment} />
                            {files.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {files.map((item, index) => (
                                        <div
                                            key={`${item.file.name}-${index}`}
                                            className="relative h-20 w-20 overflow-hidden rounded-lg border border-border bg-muted/30"
                                        >
                                            {item.preview ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    src={item.preview}
                                                    alt={item.file.name}
                                                    title={item.file.name}
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : isPdfFile(item.file) ? (
                                                <span className="flex h-full items-center justify-center p-2">
                                                    <IconPdf className="h-12 w-12" />
                                                </span>
                                            ) : (
                                                <span className="flex h-full flex-col items-center justify-center gap-1 px-1 text-center text-[10px] text-muted-foreground">
                                                    <FileText className="h-6 w-6" />
                                                    <span className="line-clamp-2 break-all">{item.file.name}</span>
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                className="absolute top-1 right-1 rounded-full bg-red-500 p-1 text-white shadow-md hover:bg-red-600"
                                                onClick={() =>
                                                    setFiles((current) => {
                                                        const removed = current[index];
                                                        if (removed?.preview) URL.revokeObjectURL(removed.preview);
                                                        return current.filter((_, itemIndex) => itemIndex !== index);
                                                    })
                                                }
                                                aria-label={t("delivery.cancel")}
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={close} disabled={saving}>
                        {t("delivery.cancel")}
                    </Button>
                    <Button type="button" onClick={submit} disabled={saving}>
                        {saving ? t("delivery.saving") : t("delivery.save")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
