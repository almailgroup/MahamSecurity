"use client";
import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { GuardLeaveBalance } from "@/actions/guardLeavePolicyAction";
import { CompanyLeavePaidType, isCompanyLeavePaid } from "@/components/common/company-leave-policy/companyLeavePolicyEnums";
import { Badge } from "@/components/ui/badge";

interface GuardLeaveBalanceModalProps {
    isOpen: boolean;
    onClose: () => void;
    leaveBalances: GuardLeaveBalance[];
    t: (key: string, options?: Record<string, unknown>) => string;
    policyName?: string;
}

const DetailItem = ({
    label,
    value,
}: {
    label: string;
    value: React.ReactNode;
}) => (
    <div className="min-w-0 space-y-1.5">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="text-sm font-medium break-words leading-relaxed">{value}</div>
    </div>
);

const StatItem = ({
    label,
    value,
    valueClassName,
}: {
    label: string;
    value: React.ReactNode;
    valueClassName?: string;
}) => (
    <div className="min-w-0 text-center sm:text-start space-y-1.5">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-xl font-semibold tabular-nums ${valueClassName || ""}`}>{value}</p>
    </div>
);

export function GuardLeaveBalanceModal({ isOpen, onClose, leaveBalances, t, policyName }: GuardLeaveBalanceModalProps) {
    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {t("guard_module.leave_balances") || "Leave Balances"}
                        {policyName ? ` - ${policyName}` : ""}
                    </DialogTitle>
                </DialogHeader>

                <div className="px-6 py-5">
                    {leaveBalances && leaveBalances.length > 0 ? (
                        <div className="space-y-6">
                            {leaveBalances.map((balance, index) => {
                                const remaining =
                                    balance.remainingDays ??
                                    Math.max(0, balance.allocatedDays - (balance.takenDays ?? 0));
                                const paidLabel = isCompanyLeavePaid(balance.leaveType)
                                    ? t("leavePolicy1.paid") || "Paid"
                                    : balance.leaveType === CompanyLeavePaidType.UNPAID
                                      ? t("leavePolicy1.unpaid") || "Unpaid"
                                      : "-";
                                const advanceRequired = Boolean(balance.advanceNoticeRequired);
                                const advanceRules = balance.advanceNoticeDays ?? [];

                                return (
                                    <section
                                        key={`${balance.leaveCode}-${index}`}
                                        className="rounded-xl border border-border/70 bg-muted/20 p-5 sm:p-6 space-y-5"
                                    >
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            <h3 className="text-base font-semibold">{balance.leaveName}</h3>
                                            <Badge variant="secondary" className="font-mono text-xs px-2.5 py-0.5">
                                                {balance.leaveCode}
                                            </Badge>
                                            <Badge
                                                variant={
                                                    isCompanyLeavePaid(balance.leaveType)
                                                        ? "lightSuccess"
                                                        : "lightSecondary"
                                                }
                                                className="px-2.5 py-0.5"
                                            >
                                                {paidLabel}
                                            </Badge>
                                        </div>

                                        <div className="grid grid-cols-3 gap-4 rounded-lg border border-border/60 bg-background/60 px-4 py-4 sm:px-5 sm:py-5">
                                            <StatItem
                                                label={t("guard_module.allocated") || "Allocated"}
                                                value={balance.allocatedDays}
                                            />
                                            <StatItem
                                                label={t("guard_module.taken") || "Taken"}
                                                value={balance.takenDays}
                                                valueClassName="text-red-500"
                                            />
                                            <StatItem
                                                label={t("guard_module.remaining") || "Remaining"}
                                                value={remaining}
                                                valueClassName="text-green-600"
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 pt-1">
                                            <DetailItem
                                                label={t("leavePolicy1.carry_forward_days") || "Carry forward (days)"}
                                                value={balance.carryForwardDays ?? 0}
                                            />
                                            <DetailItem
                                                label={t("leavePolicy1.eligible_after_days") || "Eligible after (days)"}
                                                value={balance.eligibleAfterDays ?? 0}
                                            />
                                            <DetailItem
                                                label={t("leavePolicy1.medical_doc") || "Documents required"}
                                                value={balance.medicalDocumentRequired ? t("common.yes") : t("common.no")}
                                            />
                                            <DetailItem
                                                label={t("leavePolicy1.advance_notice") || "Advance notice required"}
                                                value={
                                                    advanceRequired ? (
                                                        <div className="space-y-2">
                                                            <span>{t("common.yes")}</span>
                                                            {advanceRules.length > 0 ? (
                                                                <ul className="space-y-1.5 text-xs font-normal text-muted-foreground leading-relaxed">
                                                                    {advanceRules.map((rule, ruleIndex) => (
                                                                        <li key={ruleIndex}>
                                                                            {t("leave.advance_notice_rules_hint", {
                                                                                leaveDays: rule.leaveDays,
                                                                                applyBeforeDays: rule.applyBeforeDays,
                                                                            })}
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            ) : null}
                                                        </div>
                                                    ) : (
                                                        t("common.no")
                                                    )
                                                }
                                            />
                                        </div>
                                    </section>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="text-center text-muted-foreground py-12 px-4">
                            {t("guard_module.no_leave_balances_found") || "No leave balances found."}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
