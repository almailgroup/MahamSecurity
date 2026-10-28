"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "react-query";
import { toast } from "react-toastify";
import { Banknote, CalendarClock, Check, ChevronDown, UserX, X } from "lucide-react";
import {
  getSelfieReminderActionHistoryApi,
  reviewSelfieReminderApi,
} from "@/actions/selfieReminderAction";
import { ShiftActionContextPayload } from "@/actions/attendanceApprovalAction";
import {
  SelfieReminderActionHistoryEntry,
  SelfieReminderHistoryEventType,
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
} from "@/helpers/selfieReminderTypes";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import { getActivePenaltyOptionsApi } from "@/actions/penaltyOptionAction";
import { handleApiError } from "@/lib/validation";
import { getLocalizedText } from "@/utils/multiLangUtils";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import AttendanceApprovalExistingActionsSection from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsSection";
import { Badge } from "@/components/ui/badge";
import {
  getActorStatusLabel,
  getActorStatusVariant,
} from "@/helpers/attendanceApprovalStatusHelper";
import { getSelfieReminderActorStatus } from "@/helpers/selfieReminderApprovalStatusHelper";
import { AttendanceApprovalStatus } from "@/actions/clientCommon";

type Row = {
  _id: string;
  guardReason?: string | null;
  selfieImageUrl?: string | null;
  status?: number;
  siteStatus?: number | null;
  companyStatus?: number | null;
  siteReviewedBy?: string | null;
  companyReviewedBy?: string | null;
  actionStatus?: number | null;
  reviewDecision?: number | null;
  siteReviewDecision?: number | null;
  siteReviewAction?: number | null;
  siteReviewNotes?: string | null;
  requestedBy?: string | null;
  requestedByUserType?: number | null;
  guard?: { name?: string };
  site?: { name?: string };
  shift?: { shiftName?: string; startTime?: string; endTime?: string };
  sentAt?: string;
  deadlineAt?: string;
};

const BASE_IMAGE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

const resolveSelfieImageUrl = (url?: string | null) => {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;
  if (!BASE_IMAGE_URL) return trimmed;
  return `${BASE_IMAGE_URL.replace(/\/$/, "")}/${trimmed.replace(/^\//, "")}`;
};

type Option = { value: string; label: string };

type Props = {
  open: boolean;
  row: Row | null;
  mode: "accept" | "reject" | "apply" | "history";
  onClose: () => void;
  onDone: () => void;
  t: (key: string, options?: Record<string, unknown>) => string;
};

type HistoryPayload = {
  history: SelfieReminderActionHistoryEntry[];
  shiftContext: ShiftActionContextPayload | null;
};

const rejectActionOptions = [
  {
    value: SelfieReminderReviewAction.ABSENT,
    id: "selfie-reject-absent",
    labelKey: "selfie_reminder.action_absent",
    Icon: UserX,
  },
  {
    value: SelfieReminderReviewAction.HALF_DAY,
    id: "selfie-reject-half-day",
    labelKey: "selfie_reminder.action_half_day",
    Icon: CalendarClock,
  },
  {
    value: SelfieReminderReviewAction.PENALTY,
    id: "selfie-reject-penalty",
    labelKey: "selfie_reminder.action_penalty",
    Icon: Banknote,
  },
] as const;

const InlineSelect = ({
  value,
  placeholder,
  options,
  onChange,
  disabled,
}: {
  value: string;
  placeholder: string;
  options: Option[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value)?.label;

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [menuOpen]);

  return (
    <div ref={rootRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setMenuOpen((current) => !current)}
        className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-transparent px-3 text-sm text-start disabled:opacity-50"
      >
        <span className={`truncate ${selected ? "" : "text-muted-foreground"}`}>
          {selected || placeholder}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
      </button>
      {menuOpen ? (
        <div className="mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-border bg-card p-1 shadow-md z-50 relative">
          {options.length ? (
            options.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`flex w-full rounded-sm px-3 py-2 text-start text-sm hover:bg-primary/20 ${
                  option.value === value ? "bg-primary/20" : ""
                }`}
                onClick={() => {
                  onChange(option.value);
                  setMenuOpen(false);
                }}
              >
                {option.label}
              </button>
            ))
          ) : (
            <p className="px-3 py-2 text-sm text-muted-foreground">No data</p>
          )}
        </div>
      ) : null}
    </div>
  );
};

const SelfieHistoryList = ({
  entries,
  formatEvent,
  tz,
  t,
}: {
  entries: SelfieReminderActionHistoryEntry[];
  formatEvent: (entry: SelfieReminderActionHistoryEntry) => string;
  tz?: string;
  t: (key: string, options?: Record<string, unknown>) => string;
}) => {
  if (!entries.length) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("selfie_reminder.action_history_empty")}
      </p>
    );
  }

  return (
    <ol className="space-y-3">
      {entries.map((entry, index) => (
        <li key={entry._id} className="relative pl-5">
          <span className="absolute left-0 top-1.5 size-2 rounded-full bg-primary" />
          {index < entries.length - 1 ? (
            <span className="absolute left-[3px] top-4 bottom-[-12px] w-px bg-border" />
          ) : null}
          <div className="space-y-1 text-sm">
            <p className="font-medium text-muted-foreground">
              {formatDateInTimezone(entry.performedAt, tz, "MMM DD, YYYY HH:mm")}
            </p>
            <p className="font-medium">{formatEvent(entry)}</p>
            {entry.newPenaltyAmount != null && Number(entry.newPenaltyAmount) > 0 ? (
              <p className="text-xs text-muted-foreground">
                {t("selfie_reminder.penalty_amount")}:{" "}
                {Number(entry.newPenaltyAmount).toFixed(2)}
              </p>
            ) : null}
            {entry.remark ? (
              <p className="text-xs text-muted-foreground">{entry.remark}</p>
            ) : null}
            {entry.performedByName ? (
              <p className="text-xs text-muted-foreground">
                {t("attendance.approval_shift_action_changed_by")}{" "}
                <span className="text-foreground">{entry.performedByName}</span>
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
};

const ReviewSelfieReminderModal = ({ open, row, mode, onClose, onDone, t }: Props) => {
  const params = useParams() as { lng?: string };
  const lng = params?.lng || "en";
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const tz = adminData?.attendanceTimezone || undefined;
  const historyOnly = mode === "history";
  const [decision, setDecision] = useState<"approve" | "reject">(
    mode === "reject" ? "reject" : "approve"
  );
  const [reviewAction, setReviewAction] = useState(String(SelfieReminderReviewAction.ABSENT));
  const [penaltyOptionId, setPenaltyOptionId] = useState("");
  const [penaltyAmount, setPenaltyAmount] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDecision(mode === "reject" ? "reject" : "approve");
    setReviewAction(String(SelfieReminderReviewAction.ABSENT));
    setPenaltyOptionId("");
    setPenaltyAmount("");
    setReviewNotes("");
    setReasonError("");
  }, [open, mode, row?._id]);

  const isApprove = decision === "approve";
  const showDecisionPicker = mode === "apply";
  const showRejectActions = !historyOnly && !isApprove;

  const { data: historyPayload, isLoading: historyLoading } = useQuery(
    ["selfieReminderActionHistory", row?._id, open],
    async (): Promise<HistoryPayload> => {
      if (!row?._id) {
        return {
          history: [],
          shiftContext: null,
        };
      }
      const response = await getSelfieReminderActionHistoryApi(row._id);
      if (response?.status === 2) {
        handleApiError(response);
        return {
          history: [],
          shiftContext: null,
        };
      }
      return {
        history: Array.isArray(response?.data?.history)
          ? (response.data.history as SelfieReminderActionHistoryEntry[])
          : [],
        shiftContext:
          (response?.data?.shiftContext as ShiftActionContextPayload | null) ?? null,
      };
    },
    { enabled: open && Boolean(row?._id), staleTime: 15_000 }
  );

  const actionHistory = historyPayload?.history ?? [];
  const shiftContext = historyPayload?.shiftContext ?? null;

  const formatHistoryEvent = (entry: SelfieReminderActionHistoryEntry) => {
    if (entry.eventType === SelfieReminderHistoryEventType.APPROVED) {
      return t("selfie_reminder.history_event_approved");
    }
    if (entry.eventType === SelfieReminderHistoryEventType.SUPERSEDED) {
      return t("selfie_reminder.history_event_superseded");
    }
    if (entry.eventType === SelfieReminderHistoryEventType.ACTION_UPDATED) {
      return t("selfie_reminder.history_event_updated");
    }
    if (entry.eventType === SelfieReminderHistoryEventType.ESCALATED) {
      return t("selfie_reminder.history_event_escalated") || "Escalated to company";
    }
    if (entry.eventType === SelfieReminderHistoryEventType.REVOKED) {
      return t("selfie_reminder.history_event_revoked") || t("attendance.approval_action_revoked");
    }
    const action =
      entry.newReviewAction === SelfieReminderReviewAction.HALF_DAY
        ? t("selfie_reminder.action_half_day")
        : entry.newReviewAction === SelfieReminderReviewAction.PENALTY
          ? t("selfie_reminder.action_penalty")
          : entry.newReviewAction === SelfieReminderReviewAction.ABSENT
            ? t("selfie_reminder.action_absent")
            : "";
    return action
      ? `${t("selfie_reminder.history_event_rejected")} · ${action}`
      : t("selfie_reminder.history_event_rejected");
  };

  const { data: penaltyOptions = [], isLoading: penaltyOptionsLoading } = useQuery(
    ["activePenaltyOptionsForSelfieReview", open],
    async () => {
      const response = await getActivePenaltyOptionsApi();
      if (response?.status === 2) {
        handleApiError(response);
        return [];
      }
      return Array.isArray(response?.data)
        ? (response.data as { _id: string; title?: any; amount?: number | null }[])
        : [];
    },
    {
      enabled:
        open && showRejectActions && Number(reviewAction) === SelfieReminderReviewAction.PENALTY,
      staleTime: 60_000,
    }
  );

  const penaltySelectOptions = useMemo(
    () =>
      penaltyOptions.map((o) => {
        const label = getLocalizedText(o.title, lng);
        const safeLabel = !label || label === "-" ? String(o._id) : label;
        const text =
          o.amount != null && Number(o.amount) > 0
            ? `${safeLabel} (${Number(o.amount).toFixed(2)})`
            : safeLabel;
        return { value: String(o._id), label: text };
      }),
    [penaltyOptions, lng]
  );

  const handleClose = () => {
    if (submitting) return;
    setDecision(mode === "reject" ? "reject" : "approve");
    setReviewAction(String(SelfieReminderReviewAction.ABSENT));
    setPenaltyOptionId("");
    setPenaltyAmount("");
    setReviewNotes("");
    setReasonError("");
    onClose();
  };

  const handlePenaltyOptionChange = (id: string) => {
    setPenaltyOptionId(id);
    const opt = penaltyOptions.find((o) => String(o._id) === String(id));
    if (opt?.amount != null && Number(opt.amount) > 0) {
      setPenaltyAmount(String(opt.amount));
    }
  };

  const handleSubmit = async () => {
    if (!row?._id || historyOnly) return;
    try {
      setSubmitting(true);
      setReasonError("");

      if (isApprove) {
        const reason = reviewNotes.trim();
        if (reason.length < 5) {
          setReasonError(t("selfie_reminder.approve_reason_required"));
          return;
        }
        const response = await reviewSelfieReminderApi(row._id, {
          decision: SelfieReminderReviewDecision.ACCEPTED,
          reviewNotes: reason,
        });
        if (response?.status === 2) {
          handleApiError(response);
          return;
        }
        toast.success(response?.message || t("selfie_reminder.reviewed_successfully"));
      } else {
        const reason = reviewNotes.trim();
        if (reason.length < 5) {
          setReasonError(
            t("selfie_reminder.reject_reason_required") ||
              t("selfie_reminder.approve_reason_required")
          );
          return;
        }
        const action = Number(reviewAction) as SelfieReminderReviewAction;
        const payload: Parameters<typeof reviewSelfieReminderApi>[1] = {
          decision: SelfieReminderReviewDecision.REJECTED,
          reviewAction: action,
          reviewNotes: reason,
        };
        if (action === SelfieReminderReviewAction.PENALTY) {
          if (!penaltyOptionId) {
            toast.error(t("penalty.penalty_option_required"));
            return;
          }
          const amount = Number(penaltyAmount);
          if (!amount || amount <= 0) {
            toast.error(t("penalty.amount_positive"));
            return;
          }
          payload.penaltyOptionId = penaltyOptionId;
          payload.penaltyAmount = amount;
        }
        const response = await reviewSelfieReminderApi(row._id, payload);
        if (response?.status === 2) {
          handleApiError(response);
          return;
        }
        toast.success(response?.message || t("selfie_reminder.reviewed_successfully"));
      }
      handleClose();
      onDone();
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === "history"
      ? t("selfie_reminder.action_history")
      : mode === "accept"
        ? t("selfie_reminder.accept_reason")
        : mode === "apply"
          ? t("selfie_reminder.apply_action")
          : t("selfie_reminder.reject");

  return (
    <Dialog open={open} onOpenChange={(v) => (!v ? handleClose() : undefined)}>
      <DialogContent className="flex w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 max-h-[min(92dvh,100%)] sm:w-full">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="dialog-body min-h-0 flex-1 overflow-y-auto space-y-5 px-6 py-4">
          <AttendanceApprovalExistingActionsSection
            key={row?._id}
            isLoading={historyLoading}
            shiftContext={shiftContext}
            companyTimezone={tz || ""}
            guardNameFallback={row?.guard?.name}
            actualTimeFallback={row?.deadlineAt || row?.sentAt}
            t={t}
            variant="highlight"
            collapsible
            defaultOpen={false}
          />

          <div className="rounded-xl border bg-muted/10 px-4 py-3 space-y-1">
            <p className="text-sm font-semibold text-foreground">
              {row?.guard?.name || "-"}
            </p>
            {row?.site?.name ? (
              <p className="text-xs text-muted-foreground">
                {t("selfie_reminder.missed_selfie_site") || "Site"}: {row.site.name}
              </p>
            ) : null}
            {row ? (
              <div className="flex flex-wrap gap-3 pt-2">
                {(() => {
                  const { siteStatus, companyStatus } = getSelfieReminderActorStatus(row);
                  return (
                    <>
                      <div className="space-y-1">
                        <p className="text-[11px] text-muted-foreground">
                          {t("attendance.approval_site_status")}
                        </p>
                        <Badge variant={getActorStatusVariant(siteStatus) as any}>
                          {getActorStatusLabel(siteStatus, t)}
                        </Badge>
                        {siteStatus === AttendanceApprovalStatus.REJECTED &&
                        companyStatus === AttendanceApprovalStatus.PENDING &&
                        row.siteReviewNotes ? (
                          <p className="max-w-[220px] text-[11px] text-muted-foreground">
                            {row.siteReviewNotes}
                          </p>
                        ) : null}
                      </div>
                      <div className="space-y-1">
                        <p className="text-[11px] text-muted-foreground">
                          {t("attendance.approval_company_status")}
                        </p>
                        <Badge variant={getActorStatusVariant(companyStatus) as any}>
                          {getActorStatusLabel(companyStatus, t)}
                        </Badge>
                      </div>
                    </>
                  );
                })()}
              </div>
            ) : null}
            {row?.guardReason ? (
              <div className="rounded-lg border border-border/60 bg-card/40 p-3 space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("selfie_reminder.guard_reason")}
                </p>
                <p className="text-sm text-foreground whitespace-pre-wrap break-words">
                  {row.guardReason}
                </p>
              </div>
            ) : null}
            {resolveSelfieImageUrl(row?.selfieImageUrl) ? (
              <div className="pt-2">
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  {t("selfie_reminder.uploaded_selfie")}
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolveSelfieImageUrl(row?.selfieImageUrl)}
                  alt={row?.guard?.name || "Selfie"}
                  className="max-h-56 w-auto max-w-full rounded-lg border object-contain"
                />
              </div>
            ) : !row?.guardReason ? (
              <p className="text-sm text-muted-foreground">
                {t("selfie_reminder.no_selfie_or_reason") || "No selfie or reason submitted."}
              </p>
            ) : null}
          </div>

          {!historyOnly && showDecisionPicker ? (
            <div className="space-y-3">
              <Label className="text-base font-semibold">
                {t("selfie_reminder.decision")} <span className="text-red-600">*</span>
              </Label>
              <RadioGroup
                value={decision}
                onValueChange={(v) => {
                  setDecision(v as "approve" | "reject");
                  setReasonError("");
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <label
                  htmlFor="selfie-decision-approve"
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-colors",
                    isApprove
                      ? "border-primary bg-muted/30"
                      : "border-border bg-card hover:bg-muted/10"
                  )}
                >
                  <RadioGroupItem value="approve" id="selfie-decision-approve" />
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted/50">
                    <Check className="size-4" />
                  </div>
                  <span className="text-sm font-semibold">{t("selfie_reminder.approve")}</span>
                </label>
                <label
                  htmlFor="selfie-decision-reject"
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-colors",
                    !isApprove
                      ? "border-primary bg-muted/30"
                      : "border-border bg-card hover:bg-muted/10"
                  )}
                >
                  <RadioGroupItem value="reject" id="selfie-decision-reject" />
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted/50">
                    <X className="size-4" />
                  </div>
                  <span className="text-sm font-semibold">{t("selfie_reminder.reject")}</span>
                </label>
              </RadioGroup>
            </div>
          ) : null}

          {!historyOnly && showRejectActions ? (
            <>
              <div className="space-y-3">
                <Label className="text-base font-semibold">
                  {t("selfie_reminder.review_action")}{" "}
                  <span className="text-red-600">*</span>
                </Label>
                <RadioGroup
                  value={reviewAction}
                  onValueChange={setReviewAction}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                >
                  {rejectActionOptions.map(({ value, id, labelKey, Icon }) => {
                    const selected = Number(reviewAction) === value;
                    return (
                      <label
                        key={value}
                        htmlFor={id}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-colors",
                          selected
                            ? "border-primary bg-muted/30"
                            : "border-border bg-card hover:bg-muted/10"
                        )}
                      >
                        <RadioGroupItem value={String(value)} id={id} className="shrink-0" />
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted/50">
                          <Icon className="size-4 text-foreground" />
                        </div>
                        <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">
                          {t(labelKey)}
                        </span>
                      </label>
                    );
                  })}
                </RadioGroup>
              </div>

              {Number(reviewAction) === SelfieReminderReviewAction.PENALTY ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-sm font-medium text-muted-foreground">
                      {t("penalty.penalty_option")}
                    </Label>
                    <InlineSelect
                      value={penaltyOptionId}
                      placeholder={
                        penaltyOptionsLoading
                          ? t("common.loading") || "Loading..."
                          : t("penalty.select_penalty_option")
                      }
                      options={penaltySelectOptions}
                      onChange={handlePenaltyOptionChange}
                      disabled={penaltyOptionsLoading}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-sm font-medium text-muted-foreground">
                      {t("penalty.penalty_amount")}
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      value={penaltyAmount}
                      onChange={(e) => setPenaltyAmount(e.target.value)}
                    />
                  </div>
                </>
              ) : null}
            </>
          ) : null}

          {!historyOnly ? (
            <div className="flex flex-col gap-1.5">
              <Label className="text-sm font-medium text-muted-foreground">
                {isApprove
                  ? t("selfie_reminder.approve_reason")
                  : t("selfie_reminder.reject_reason") || t("common.reason") || "Reason"}{" "}
                <span className="text-red-600">*</span>
              </Label>
              <Textarea
                value={reviewNotes}
                onChange={(e) => {
                  setReviewNotes(e.target.value);
                  if (reasonError) setReasonError("");
                }}
                rows={3}
                placeholder={
                  isApprove
                    ? t("selfie_reminder.approve_reason_placeholder")
                    : t("selfie_reminder.reject_reason_placeholder") ||
                      t("selfie_reminder.approve_reason_placeholder")
                }
                className={reasonError ? "border-destructive" : undefined}
              />
              {reasonError ? (
                <p className="text-sm text-destructive">{reasonError}</p>
              ) : null}
            </div>
          ) : null}

          {historyOnly ? (
            <div className="space-y-4 rounded-xl border bg-muted/10 px-4 py-4">
              <h4 className="text-sm font-semibold">{t("selfie_reminder.history_this_reminder")}</h4>
              {historyLoading ? (
                <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
              ) : (
                <SelfieHistoryList
                  entries={actionHistory}
                  formatEvent={formatHistoryEvent}
                  tz={tz}
                  t={t}
                />
              )}
            </div>
          ) : null}
        </div>
        <DialogFooter className="shrink-0 border-t px-6 py-4">
          <Button variant="outline" onClick={handleClose} disabled={submitting}>
            {historyOnly ? t("common.close") || t("common.cancel") : t("common.cancel")}
          </Button>
          {!historyOnly ? (
            <Button onClick={handleSubmit} disabled={submitting}>
              {submitting ? t("common.saving") || "Saving..." : t("common.submit")}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ReviewSelfieReminderModal;
