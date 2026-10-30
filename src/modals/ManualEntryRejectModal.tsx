"use client";

import { rejectManualEntryRequest } from "@/actions/manualEntryAction";
import type { ManualEntryRequestPayload } from "@/actions/manualEntryAction";
import ManualEntryShiftDetailSections from "@/components/common/manual-entry/ManualEntryShiftDetailSections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { manualEntryRejectValidationSchema } from "@/validation/validations";
import { Loader } from "lucide-react";
import { FC, useState } from "react";
import { ErrorMessage, FormikProvider, useFormik } from "formik";
import { useQuery } from "react-query";
import { useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { loadManualEntryDetailExtras } from "@/helpers/manualEntryActionUiHelper";
import {
    SIDEBAR_PENDING_COUNTS_QUERY_KEY,
    MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY,
} from "@/hooks/useSidebarPendingCounts";

interface Props {
    open: boolean;
    close: () => void;
    editData: ManualEntryRequestPayload | null;
    companyTimezone?: string;
    t: (key: string) => string;
}

const dialogClass =
    "flex w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 max-h-[min(92dvh,100%)] sm:w-full top-[max(1rem,50%-46dvh)] translate-y-0 sm:top-[50%] sm:translate-y-[-50%]";

const ManualEntryRejectModal: FC<Props> = ({ open, close, editData, companyTimezone = "", t }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const schema = manualEntryRejectValidationSchema(t);

    const { data: detailExtras } = useQuery(
        ["manual-entry-detail-extras", editData?._id],
        () => loadManualEntryDetailExtras(String(editData?._id)),
        {
            enabled: open && Boolean(editData?._id),
            staleTime: 30_000,
        }
    );

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
    };

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            requestId: editData?._id ?? "",
            rejectionReason: "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                const response = await rejectManualEntryRequest(values.requestId, values.rejectionReason.trim());
                if (response?.status === 2) {
                    handleApiError(response, setFieldError);
                    return;
                }
                toast.success(response?.message || t("attendance.manual_entry_rejected"));
                queryClient.invalidateQueries(["manual-entry-list"]);
                queryClient.invalidateQueries(["attendance-list"]);
                queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                queryClient.invalidateQueries([MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY]);
                handleClose();
            } finally {
                setBtnLoading(false);
            }
        },
    });

    const { handleSubmit, resetForm, getFieldProps, setFieldError } = formik;

    useHeadlessDialogEscapeClose(open, handleClose);

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                if (!value) handleClose();
            }}
        >
            <DialogContent className={dialogClass}>
                <DialogHeader className="shrink-0 px-4 pt-4 sm:px-6">
                    <DialogTitle className="pr-8 text-left break-words">
                        {t("attendance.approval_reject_reason")}
                    </DialogTitle>
                </DialogHeader>
                <FormikProvider value={formik}>
                    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-5 px-4 py-4 sm:px-6 sm:pt-2">
                            <ManualEntryShiftDetailSections
                                shiftContext={detailExtras?.shiftContext}
                                shiftActionHistoryByRequest={detailExtras?.shiftActionHistoryByRequest}
                                currentRequestId={editData?._id}
                                companyTimezone={companyTimezone}
                                guardNameFallback={editData?.guard?.name}
                                panelVariant="highlight"
                                collapseRequestsPanel
                                requestsPanelDefaultOpen={false}
                                showActionHistory={false}
                                helpTextKey="attendance.manual_entry_same_day_requests_reject_help"
                                t={t}
                            />
                            <div className="space-y-2 rounded-lg border border-border bg-muted/10 p-4">
                                <Label htmlFor="manualEntryRejectionReason" className="text-base font-semibold">
                                    {t("attendance.approval_enter_reason")}{" "}
                                    <span className="text-red-600">*</span>
                                </Label>
                                <Input
                                    id="manualEntryRejectionReason"
                                    type="text"
                                    placeholder={t("attendance.approval_enter_reason")}
                                    {...getFieldProps("rejectionReason")}
                                />
                                <ErrorMessage
                                    name="rejectionReason"
                                    component="span"
                                    className="pt-1 text-sm text-red-600"
                                />
                            </div>
                        </div>
                        <DialogFooter className="shrink-0 border-t border-border px-4 py-4 sm:px-6">
                            <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleClose}
                                    disabled={btnLoading}
                                    className="h-11 w-full sm:w-auto"
                                >
                                    {t("common.cancel")}
                                </Button>
                                <Button type="submit" disabled={btnLoading} className="h-11 w-full sm:w-auto">
                                    {btnLoading ? (
                                        <Loader className="h-4 w-4 animate-spin" />
                                    ) : (
                                        t("site.submit")
                                    )}
                                </Button>
                            </div>
                        </DialogFooter>
                    </form>
                </FormikProvider>
            </DialogContent>
        </Dialog>
    );
};

export default ManualEntryRejectModal;
