"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FC, useState, useEffect } from "react";
import { useFormik, FormikProvider } from "formik";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { createPenaltyApi } from "@/actions/penaltyAction";
import { createPenaltyValidationSchema } from "@/validation/validations";
import { getGuardList } from "@/actions/authAction";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup } from "@/components/ui/select";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import { useAuthStore } from "@/hooks/useAuthStore";
import {
    formatPickerDateAsYmd,
    getTimezoneTodayLocalDate,
    getTimezoneTodayYmd,
} from "@/helpers/timezoneHelper";

interface Props {
    open: boolean;
    close: () => void;
    guardData?: {
        _id: string;
        name: string;
        assignedSite?: {
            _id: string;
            name: string;
        } | null;
        siteName?: string | null;
    } | null;
    t: (key: string) => string;
    onSuccess?: () => void;
}

const IssuePenaltyModal: FC<Props> = ({ open, close, guardData, t, onSuccess }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone || "UTC";
    const [btnLoading, setBtnLoading] = useState(false);
    const [guardsList, setGuardsList] = useState<any[]>([]);
    const [isFetchingGuards, setIsFetchingGuards] = useState(false);
    const [sitePenaltyAmountStr, setSitePenaltyAmountStr] = useState("");

    const todayInCompanyTz = getTimezoneTodayLocalDate(companyTimezone);
    const todayYmdInCompanyTz = getTimezoneTodayYmd(companyTimezone);

    const schema = createPenaltyValidationSchema(t, companyTimezone);

    // Fetch guards list if no guardData is provided
    useEffect(() => {
        if (open && !guardData) {
            setIsFetchingGuards(true);
            getGuardList({ isActive: "1", isPermission: true })
                .then((res) => {
                    if (res?.data) {
                        setGuardsList(res.data);
                    }
                })
                .finally(() => {
                    setIsFetchingGuards(false);
                });
        }
    }, [open, guardData]);

    const { mutateAsync: issuePenalty } = useMutation(
        async (data: { guardId: string; comments: string; penaltyAmount: number; date?: string }) => {
            return await createPenaltyApi(data);
        },
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data?.message || t("penalty.success_created"));
                    handleClose();
                    if (onSuccess) onSuccess();
                }
                setBtnLoading(false);
            },
            onError: () => {
                setBtnLoading(false);
            },
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            guardId: guardData?._id || "",
            comments: "",
            sitePenaltyAmount: "" as any,
            date: todayYmdInCompanyTz,
        },
        validateOnBlur: true,
        validateOnChange: true,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            if (!values.guardId) return;
            setBtnLoading(true);
            try {
                await issuePenalty({
                    guardId: values.guardId,
                    comments: values.comments,
                    penaltyAmount: values.sitePenaltyAmount,
                    date: values.date || undefined,
                });
            } catch {
                setBtnLoading(false);
            }
        },
    });

    const handleClose = () => {
        close();
        resetForm();
        setSitePenaltyAmountStr("");
        setBtnLoading(false);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue } = formik;

    useEffect(() => {
        if (!open) return;
        setFieldValue("date", todayYmdInCompanyTz);
        setSitePenaltyAmountStr("");
    }, [open, todayYmdInCompanyTz, setFieldValue]);

    useHeadlessDialogEscapeClose(open, handleClose);



    return (
        <Dialog
            open={open}
            onOpenChange={(v) => {
                if (!v) handleClose();
            }}
        >
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{t("penalty.issue_penalty")}</DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="flex flex-col">
                            <div className="px-6 pt-4 pb-4 space-y-4">
                                {guardData ? (
                                    <>
                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-1">
                                                {t("penalty.guard_name")}
                                            </label>
                                            <Input
                                                type="text"
                                                value={guardData.name || ""}
                                                disabled
                                                className="bg-muted text-muted-foreground cursor-not-allowed"
                                            />
                                        </div>

                                    </>
                                ) : (
                                    <div>
                                        <label htmlFor="guardId" className="block text-sm font-medium text-foreground mb-1">
                                            {t("penalty.select_guard") || "Select Employee"}
                                            <span className="text-red-500 ms-1">*</span>
                                        </label>
                                        <Select
                                            value={formik.values.guardId}
                                            onValueChange={(val) => {
                                                setFieldValue("guardId", val);
                                            }}
                                            disabled={isFetchingGuards}
                                        >
                                            <SelectTrigger className="w-full h-10">
                                                <SelectValue placeholder={isFetchingGuards ? "Loading Employees..." : (t("penalty.select_guard_placeholder") || "Select Employee...")} />
                                            </SelectTrigger>
                                            <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_employee") || "Search employee..."}>
                                                <SelectGroup>
                                                    {guardsList.map((guard: any) => (
                                                         <SelectItem key={guard._id} value={guard._id}>
                                                             <div className="flex items-center justify-between w-full gap-4">
                                                                 <span>
                                                                     {guard.name}
                                                                 </span>
                                                                 {guard.email && (
                                                                     <span className="text-xs text-muted-foreground truncate max-w-[160px]">
                                                                         ({guard.email})
                                                                     </span>
                                                                 )}
                                                             </div>
                                                         </SelectItem>
                                                    ))}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        {formik.touched.guardId && formik.errors.guardId && (
                                            <span className="pt-1 text-red-600 text-sm block">
                                                {formik.errors.guardId}
                                            </span>
                                        )}
                                    </div>
                                )}



                                <div>
                                    <label htmlFor="date" className="block text-sm font-medium text-foreground mb-1">
                                        {t("penalty.date") || "Date"}
                                    </label>
                                    <AdvanceDatePicker
                                        date={formik.values.date || undefined}
                                        onDateChange={(val) => {
                                            const formatted = val ? formatPickerDateAsYmd(val) ?? "" : "";
                                            setFieldValue("date", formatted);
                                            formik.setFieldTouched("date", true, false);
                                        }}
                                        placeholder={t("date_time_picker.placeholder") || "DD/MM/YYYY"}
                                        today={todayInCompanyTz}
                                        maxDate={todayInCompanyTz}
                                    />
                                    {formik.touched.date && formik.errors.date && (
                                        <span className="pt-1 text-red-600 text-sm block">
                                            {formik.errors.date as string}
                                        </span>
                                    )}
                                </div>

                                <div>
                                    <label htmlFor="comments" className="block text-sm font-medium text-foreground mb-1">
                                        {t("penalty.comments")}
                                        <span className="text-red-500 ms-1">*</span>
                                    </label>
                                    <Textarea
                                        id="comments"
                                        placeholder={t("penalty.comments_required")}
                                        {...getFieldProps("comments")}
                                        rows={3}
                                    />
                                    {formik.touched.comments && formik.errors.comments && (
                                        <span className="pt-1 text-red-600 text-sm block">
                                            {formik.errors.comments}
                                        </span>
                                    )}
                                </div>

                                <div>
                                    <label htmlFor="sitePenaltyAmount" className="block text-sm font-medium text-foreground mb-1">
                                        {t("penalty.penalty_amount")}
                                        <span className="text-red-500 ms-1">*</span>
                                    </label>
                                    <Input
                                        id="sitePenaltyAmount"
                                        type="number"
                                        min="0"
                                        max="99999.99"
                                        step="0.01"
                                        placeholder="0.00"
                                        value={sitePenaltyAmountStr}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (val === "" || /^\d*(\.\d{0,2})?$/.test(val)) {
                                                setSitePenaltyAmountStr(val);
                                                setFieldValue("sitePenaltyAmount", val === "" ? "" : Number(val));
                                                if (!formik.touched.sitePenaltyAmount) {
                                                    formik.setFieldTouched("sitePenaltyAmount", true, false);
                                                }
                                            }
                                        }}
                                        onBlur={formik.handleBlur}
                                    />
                                    {formik.touched.sitePenaltyAmount && formik.errors.sitePenaltyAmount && (
                                        <span className="pt-1 text-red-600 text-sm block">
                                            {formik.errors.sitePenaltyAmount as string}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <DialogFooter className="px-6 pb-4">
                                <Button type="submit" disabled={btnLoading} className="w-full">
                                    {btnLoading ? (
                                        <Loader className="w-4 h-4 animate-spin" />
                                    ) : (
                                        t("penalty.submit")
                                    )}
                                </Button>
                            </DialogFooter>
                        </form>
                    </FormikProvider>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default IssuePenaltyModal;
