"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { closeDelivery, reviewDelivery } from "@/actions/deliveryAction";
import {
    DeliveryOrigin,
    DeliveryRecord,
    DeliveryStatus,
} from "@/actions/deliveryTypes";
import { UserType } from "@/actions/clientCommon";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { deliveryErrorMessage, deliveryTypeTitle, personName } from "./deliveryLabels";
import DeliveryHistoryTimeline from "./DeliveryHistoryTimeline";

const whenLabel = (value: string | null | undefined, timezone?: string) => {
    if (!value) return "";
    const formatted = formatDateInTimezone(value, timezone || "UTC", "DD-MM-YYYY HH:mm");
    return formatted === "-" ? "" : formatted;
};

type Mode = "approve" | "close" | null;

export default function DeliveryDetailModal({
    open,
    delivery,
    userType,
    companyTimezone,
    lng,
    t,
    onOpenChange,
    onChanged,
}: {
    open: boolean;
    delivery: DeliveryRecord | null;
    userType?: number;
    companyTimezone?: string;
    lng?: string;
    t: (key: string) => string;
    onOpenChange: (open: boolean) => void;
    onChanged: () => void;
}) {
    const [mode, setMode] = useState<Mode>(null);
    const [comment, setComment] = useState("");
    const [saving, setSaving] = useState(false);
    const [fieldError, setFieldError] = useState<{ comment?: string }>({});

    if (!delivery) return null;

    const isClient = userType === UserType.SITE_MANAGEMENT;
    const canApprove = isClient && delivery.status === DeliveryStatus.RECEIVED;
    const canClose =
        isClient &&
        (delivery.status === DeliveryStatus.RECEIVED ||
            delivery.status === DeliveryStatus.APPROVED);
    const statusLabel: Record<number, string> = {
        [DeliveryStatus.WAITING_FOR_GUARD]: t("delivery.status_waiting"),
        [DeliveryStatus.EXPECTED]: t("delivery.status_expected"),
        [DeliveryStatus.RECEIVED]: t("delivery.status_received"),
        [DeliveryStatus.APPROVED]: t("delivery.status_approved"),
        [DeliveryStatus.COMPLETED]: t("delivery.status_closed"),
    };
    const chooseMode = (next: Mode) => {
        setMode(next);
        setComment("");
        setFieldError({});
    };

    const resetAction = () => {
        setMode(null);
        setComment("");
        setFieldError({});
    };

    const submit = async () => {
        if (!mode) return;
        const trimmed = comment.trim();
        if (mode === "approve" && !trimmed) {
            setFieldError({ comment: t("delivery.handling_comment_required") });
            return;
        }
        setFieldError({});
        setSaving(true);
        try {
            const response: any =
                mode === "approve"
                    ? await reviewDelivery({
                          deliveryId: delivery._id,
                          action: "approve",
                          comment: trimmed,
                      })
                    : await closeDelivery({
                          deliveryId: delivery._id,
                          comment: trimmed || undefined,
                      });
            if (response?.status === 2) {
                toast.error(deliveryErrorMessage(response, t("delivery.failed")));
                return;
            }
            toast.success(response?.message || t("delivery.saved"));
            resetAction();
            onOpenChange(false);
            onChanged();
        } catch (error: any) {
            toast.error(error?.message || t("delivery.failed"));
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!next) resetAction();
                onOpenChange(next);
            }}
        >
            <DialogContent className="max-w-lg overflow-hidden">
                <DialogHeader>
                    <DialogTitle>{t("delivery.details")}</DialogTitle>
                </DialogHeader>
                <div className="dialog-body max-h-[70vh] overflow-y-auto">
                    <div className="flex flex-col gap-3 px-6 py-5 text-sm">
                        <p>
                            <span className="text-muted-foreground">{t("delivery.status")}: </span>
                            {statusLabel[delivery.status] || t("delivery.status")}
                        </p>
                        <p>
                            <span className="text-muted-foreground">{t("delivery.origin")}: </span>
                            {delivery.origin === DeliveryOrigin.WALK_IN
                                ? t("delivery.walk_in")
                                : t("delivery.expected")}
                        </p>
                        <p>
                            <span className="text-muted-foreground">{t("delivery.kind")}: </span>
                            {deliveryTypeTitle(delivery.deliveryType, lng) || "—"}
                        </p>
                        <p>
                            <span className="text-muted-foreground">{t("delivery.site")}: </span>
                            {personName(delivery.siteManagementId) || "—"}
                        </p>
                        <p>
                            <span className="text-muted-foreground">{t("delivery.guard")}: </span>
                            {personName(delivery.guardId) || "—"}
                        </p>
                        {delivery.expectedAt && (
                            <p>
                                <span className="text-muted-foreground">
                                    {t("delivery.expected_time")}:{" "}
                                </span>
                                {whenLabel(delivery.expectedAt, companyTimezone)}
                            </p>
                        )}
                        {delivery.comment && (
                            <p className="whitespace-pre-wrap">
                                <span className="text-muted-foreground">{t("delivery.comment")}: </span>
                                {delivery.comment}
                            </p>
                        )}
                        <div className="border-t border-border pt-4">
                            <h3 className="mb-4 text-sm font-semibold">{t("delivery.history")}</h3>
                            <DeliveryHistoryTimeline
                                entries={delivery.activities || []}
                                t={t}
                                companyTimezone={companyTimezone}
                                originalComment={delivery.comment}
                            />
                        </div>

                        {mode === "approve" && (
                            <div className="flex flex-col gap-3 border-t pt-3">
                                <div className="flex flex-col gap-2">
                                    <Label>
                                        {t("delivery.handling_comment")}
                                        <span className="text-red-500 ms-1">*</span>
                                    </Label>
                                    <Textarea
                                        value={comment}
                                        maxLength={2000}
                                        placeholder={t("delivery.handling_comment_placeholder")}
                                        className={fieldError.comment ? "border-red-500" : ""}
                                        onChange={(event) => {
                                            setComment(event.target.value);
                                            if (event.target.value.trim()) {
                                                setFieldError((current) => ({
                                                    ...current,
                                                    comment: undefined,
                                                }));
                                            }
                                        }}
                                    />
                                    {fieldError.comment && (
                                        <span className="text-sm text-red-600">
                                            {fieldError.comment}
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                        {mode === "close" && (
                            <div className="flex flex-col gap-3 border-t pt-3">
                                <div className="flex flex-col gap-2">
                                    <Label>{t("delivery.comment")}</Label>
                                    <Textarea
                                        value={comment}
                                        maxLength={2000}
                                        onChange={(event) => setComment(event.target.value)}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <DialogFooter>
                    {mode ? (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={resetAction}
                                disabled={saving}
                            >
                                {t("delivery.cancel")}
                            </Button>
                            <Button type="button" onClick={submit} disabled={saving}>
                                {saving
                                    ? t("delivery.saving")
                                    : mode === "approve"
                                      ? t("delivery.approve")
                                      : t("delivery.save")}
                            </Button>
                        </>
                    ) : (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => onOpenChange(false)}
                            >
                                {t("delivery.done")}
                            </Button>
                            {canApprove && (
                                <Button type="button" onClick={() => chooseMode("approve")}>
                                    {t("delivery.approve")}
                                </Button>
                            )}
                            {canClose && (
                                <Button type="button" onClick={() => chooseMode("close")}>
                                    {t("delivery.close")}
                                </Button>
                            )}
                        </>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
