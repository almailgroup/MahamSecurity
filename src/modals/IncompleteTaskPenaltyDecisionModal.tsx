"use client";

import { FC, useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PenaltyAmountInput } from "@/components/common/penalty/PenaltyAmountInput";
import { Loader } from "lucide-react";
import { toast } from "react-toastify";
import { decideIncompleteTaskPenalties } from "@/actions/payrollAction";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { cn } from "@/lib/utils";
import {
  getPenaltyAmountValidationError,
  PenaltySalaryLimit,
  sanitizePenaltyAmountInput,
} from "@/helpers/penaltyAmountInputHelper";
import { getPenaltySalaryLimitApi } from "@/actions/penaltyAction";

export type IncompleteTaskPenaltyRow = {
  _id: string;
  guardId: string;
  guardName?: string;
  taskTitle?: string;
  startDate?: string;
  deadlineAt?: string;
};

type DecisionState = {
  applyPenalty: boolean | null;
  penaltyAmount: string;
  comments: string;
  choiceError?: string;
  amountError?: string;
  commentsError?: string;
};

interface Props {
  open: boolean;
  close: () => void;
  tasks: IncompleteTaskPenaltyRow[];
  month: number;
  year: number;
  t: (key: string, fallback?: string) => string;
  onCompleted: () => void;
}

const IncompleteTaskPenaltyDecisionModal: FC<Props> = ({
  open,
  close,
  tasks,
  month,
  year,
  t,
  onCompleted,
}) => {
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const companyTimezone = adminData?.attendanceTimezone || "UTC";
  const [btnLoading, setBtnLoading] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, DecisionState>>({});
  const [salaryLimitsByGuard, setSalaryLimitsByGuard] = useState<Record<string, PenaltySalaryLimit | null>>({});

  useEffect(() => {
    if (!open) return;
    const next: Record<string, DecisionState> = {};
    tasks.forEach((task) => {
      next[task._id] = {
        applyPenalty: null,
        penaltyAmount: "",
        comments: "",
      };
    });
    setDecisions(next);
    setSalaryLimitsByGuard({});

    const uniqueGuardIds = Array.from(new Set(tasks.map((task) => String(task.guardId)).filter(Boolean)));
    uniqueGuardIds.forEach((guardId) => {
      const task = tasks.find((row) => String(row.guardId) === guardId);
      const date =
        task?.startDate && /^\d{4}-\d{2}-\d{2}/.test(String(task.startDate))
          ? String(task.startDate).slice(0, 10)
          : `${year}-${String(month).padStart(2, "0")}-01`;
      getPenaltySalaryLimitApi(guardId, date).then((res) => {
        setSalaryLimitsByGuard((prev) => ({
          ...prev,
          [guardId]: res?.status === 2 || !res?.data ? null : (res.data as PenaltySalaryLimit),
        }));
      });
    });
  }, [open, tasks, month, year]);

  useHeadlessDialogEscapeClose(open, close);

  const groupedTasks = useMemo(() => {
    const groups = new Map<string, IncompleteTaskPenaltyRow[]>();
    for (const task of tasks) {
      const key = String(task.guardId || task.guardName || "unknown");
      const list = groups.get(key) || [];
      list.push(task);
      groups.set(key, list);
    }
    return Array.from(groups.entries()).map(([guardKey, rows]) => ({
      guardKey,
      guardName: rows[0]?.guardName || "-",
      rows,
    }));
  }, [tasks]);

  const undecidedCount = useMemo(
    () => tasks.filter((task) => decisions[task._id]?.applyPenalty === null).length,
    [tasks, decisions]
  );

  const updateDecision = (id: string, patch: Partial<DecisionState>) => {
    setDecisions((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        ...patch,
      },
    }));
  };

  const handleSubmit = async () => {
    const payloadDecisions = [];
    let hasError = false;
    const next: Record<string, DecisionState> = { ...decisions };

    for (const task of tasks) {
      const row = next[task._id] || {
        applyPenalty: null,
        penaltyAmount: "",
        comments: "",
      };
      const cleared: DecisionState = {
        ...row,
        choiceError: undefined,
        amountError: undefined,
        commentsError: undefined,
      };

      if (cleared.applyPenalty === null) {
        cleared.choiceError = t(
          "salary.incomplete_penalty_choice_required",
          "Please choose Apply penalty or Do not apply."
        );
        next[task._id] = cleared;
        hasError = true;
        continue;
      }

      if (cleared.applyPenalty) {
        const amountStr = sanitizePenaltyAmountInput(cleared.penaltyAmount || "").trim();
        const limit = salaryLimitsByGuard[String(task.guardId)];
        if (!limit?.hasSalary || !limit.maxPenaltyAmount) {
          cleared.amountError =
            t("penalty.salary_required") ||
            "Please add salary details first before taking a penalty action.";
          hasError = true;
        } else {
          const amountError = getPenaltyAmountValidationError(
            amountStr,
            t as any,
            limit.maxPenaltyAmount
          );
          if (amountError) {
            cleared.amountError = amountError;
            hasError = true;
          }
        }
        if (!cleared.comments || cleared.comments.trim().length < 5) {
          cleared.commentsError = t(
            "penalty.comments_min_length",
            "Comments must be at least 5 characters."
          );
          hasError = true;
        }
        next[task._id] = cleared;
        if (cleared.amountError || cleared.commentsError) continue;

        payloadDecisions.push({
          scheduledTaskId: task._id,
          applyPenalty: true,
          penaltyAmount: Number(amountStr),
          comments: cleared.comments.trim(),
        });
      } else {
        next[task._id] = cleared;
        payloadDecisions.push({
          scheduledTaskId: task._id,
          applyPenalty: false,
        });
      }
    }

    setDecisions(next);
    if (hasError) return;

    setBtnLoading(true);
    try {
      const response = await decideIncompleteTaskPenalties({
        month,
        year,
        decisions: payloadDecisions,
      });
      if (response?.status === 2) {
        const msg =
          typeof response?.error?.error === "string"
            ? response.error.error
            : t("common.error", "Error");
        toast.error(msg);
        return;
      }
      const failed = (response?.data || []).filter((item: any) => item.error);
      if (failed.length > 0) {
        toast.error(
          t(
            "salary.incomplete_penalty_partial_error",
            "Some incomplete task decisions failed. Please review and retry."
          )
        );
        return;
      }
      toast.success(
        t("penalty.incomplete_decisions_saved", "Incomplete task penalty decisions saved successfully.")
      );
      onCompleted();
      close();
    } finally {
      setBtnLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent className="max-w-2xl p-0 gap-0 max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="px-6 py-4 border-b border-border shrink-0">
          <DialogTitle className="text-left text-lg">
            {t("salary.incomplete_task_penalty_title", "Incomplete tasks before salary release")}
          </DialogTitle>
          <p className="text-sm text-muted-foreground text-left pt-1">
            {t(
              "salary.incomplete_task_penalty_help",
              "Choose Apply or Skip for each incomplete task. Applied penalties need an amount and comment. Skipped choices are saved and locked after salary release."
            )}
          </p>
          <p className="text-xs text-muted-foreground text-left pt-2">
            {`${tasks.length} ${t("salary.incomplete_tasks_label", "incomplete task(s)")}`}
            {undecidedCount > 0
              ? ` · ${undecidedCount} ${t("salary.incomplete_pending_choice", "pending choice")}`
              : ""}
          </p>
        </DialogHeader>

        <div className="px-6 py-4 space-y-6 overflow-y-auto flex-1 custom-scrollbar">
          {groupedTasks.map((group) => (
            <section key={group.guardKey} className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground tracking-wide">
                {group.guardName}
              </h3>
              <div className="space-y-3">
                {group.rows.map((task) => {
                  const row = decisions[task._id] || {
                    applyPenalty: null,
                    penaltyAmount: "",
                    comments: "",
                  };
                  const applySelected = row.applyPenalty === true;
                  const skipSelected = row.applyPenalty === false;
                  const hasError = !!(row.choiceError || row.amountError || row.commentsError);

                  return (
                    <div
                      key={task._id}
                      className={cn(
                        "rounded-lg border border-border bg-background/40 p-4 space-y-3",
                        hasError && "border-red-500/60"
                      )}
                    >
                      <div className="min-w-0">
                        <p
                          className="text-sm font-medium text-foreground truncate"
                          title={task.taskTitle || undefined}
                        >
                          {task.taskTitle || t("task.task", "Task")}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {formatDateInTimezone(task.startDate, companyTimezone, "DD MMM YYYY")}
                        </p>
                      </div>

                      <div
                        className="grid grid-cols-2 gap-2"
                        role="group"
                        aria-label={t("salary.penalty_decision", "Penalty decision")}
                      >
                        <button
                          type="button"
                          className={cn(
                            "h-10 rounded-md border text-sm font-semibold transition-colors",
                            applySelected
                              ? "border-red-500 bg-red-500/15 text-red-400"
                              : "border-border bg-transparent text-muted-foreground hover:border-red-500/50 hover:text-foreground"
                          )}
                          onClick={() => {
                            updateDecision(task._id, {
                              applyPenalty: true,
                              choiceError: undefined,
                              amountError: undefined,
                              commentsError: undefined,
                            });
                          }}
                        >
                          {t("salary.apply_penalty", "Apply penalty")}
                        </button>
                        <button
                          type="button"
                          className={cn(
                            "h-10 rounded-md border text-sm font-semibold transition-colors",
                            skipSelected
                              ? "border-emerald-500 bg-emerald-500/15 text-emerald-400"
                              : "border-border bg-transparent text-muted-foreground hover:border-emerald-500/50 hover:text-foreground"
                          )}
                          onClick={() =>
                            updateDecision(task._id, {
                              applyPenalty: false,
                              penaltyAmount: "",
                              comments: "",
                              choiceError: undefined,
                              amountError: undefined,
                              commentsError: undefined,
                            })
                          }
                        >
                          {t("salary.skip_penalty", "Do not apply")}
                        </button>
                      </div>
                      {row.choiceError && (
                        <p className="text-xs text-red-500 font-medium">{row.choiceError}</p>
                      )}

                      {applySelected && (
                        <div className="space-y-3 pt-1 border-t border-border/70">
                          <div>
                            <label className="text-sm font-medium mb-1.5 block">
                              {t("penalty.penalty_amount") || t("penalty.amount", "Penalty amount")}
                              <span className="text-red-500 ms-1">*</span>
                            </label>
                            <PenaltyAmountInput
                              value={row.penaltyAmount}
                              placeholder="0.00"
                              className={cn(row.amountError && "border-red-500 focus-visible:ring-red-500")}
                              onChange={(e) => {
                                const val = sanitizePenaltyAmountInput(e.target.value);
                                updateDecision(task._id, {
                                  penaltyAmount: val,
                                  amountError: undefined,
                                });
                              }}
                            />
                            {row.amountError && (
                              <p className="pt-1 text-xs text-red-500 font-medium">{row.amountError}</p>
                            )}
                          </div>
                          <div>
                            <label className="text-sm font-medium mb-1.5 block">
                              {t("penalty.comments", "Comments")}
                              <span className="text-red-500 ms-1">*</span>
                            </label>
                            <Textarea
                              value={row.comments}
                              onChange={(e) =>
                                updateDecision(task._id, {
                                  comments: e.target.value,
                                  commentsError: undefined,
                                })
                              }
                              rows={2}
                              placeholder={t(
                                "salary.incomplete_penalty_comments_placeholder",
                                "Enter reason (min 5 characters)"
                              )}
                              className={cn(row.commentsError && "border-red-500 focus-visible:ring-red-500")}
                            />
                            {row.commentsError && (
                              <p className="pt-1 text-xs text-red-500 font-medium">{row.commentsError}</p>
                            )}
                          </div>
                        </div>
                      )}

                      {skipSelected && (
                        <p className="text-xs text-muted-foreground">
                          {t(
                            "salary.skip_penalty_note",
                            "No penalty will be added for this task. This choice will be locked after salary release."
                          )}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <DialogFooter className="px-6 py-4 border-t border-border gap-2 shrink-0 sm:justify-end">
          <Button type="button" variant="outline" onClick={close} disabled={btnLoading}>
            {t("common.cancel", "Cancel")}
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={btnLoading || tasks.length === 0}
          >
            {btnLoading ? (
              <Loader className="w-4 h-4 animate-spin" />
            ) : (
              t("salary.save_and_continue_release", "Save & continue release")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default IncompleteTaskPenaltyDecisionModal;
