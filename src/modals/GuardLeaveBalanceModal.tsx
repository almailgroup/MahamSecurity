"use client";
import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { GuardLeaveBalance } from "@/actions/guardLeavePolicyAction";

interface GuardLeaveBalanceModalProps {
    isOpen: boolean;
    onClose: () => void;
    leaveBalances: GuardLeaveBalance[];
    t: (key: string) => string;
    policyName?: string;
}

export function GuardLeaveBalanceModal({ isOpen, onClose, leaveBalances, t, policyName }: GuardLeaveBalanceModalProps) {
    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {t("guard_module.leave_balances") || "Leave Balances"}
                        {policyName ? ` - ${policyName}` : ""}
                    </DialogTitle>
                </DialogHeader>
                <div className="mt-4">
                    {leaveBalances && leaveBalances.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="border-b border-border bg-gray-50 dark:bg-[#1a1a1a] text-gray-500 dark:text-gray-400 uppercase text-xs tracking-wider">
                                    <tr>
                                        <th className="px-4 py-3 font-semibold">{t("guard_module.leave_name") || "Leave Name"}</th>
                                        <th className="px-4 py-3 font-semibold">{t("guard_module.leave_code") || "Code"}</th>
                                        <th className="px-4 py-3 font-semibold text-center">{t("guard_module.allocated") || "Allocated"}</th>
                                        <th className="px-4 py-3 font-semibold text-center">{t("guard_module.taken") || "Taken"}</th>
                                        <th className="px-4 py-3 font-semibold text-center">{t("guard_module.remaining") || "Remaining"}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {leaveBalances.map((balance, index) => (
                                        <tr key={index} className="border-b border-border hover:bg-muted/50 transition-colors">
                                            <td className="px-4 py-3 font-medium">{balance.leaveName}</td>
                                            <td className="px-4 py-3">{balance.leaveCode}</td>
                                            <td className="px-4 py-3 text-center">{balance.allocatedDays}</td>
                                            <td className="px-4 py-3 text-center text-red-500">{balance.takenDays}</td>
                                            <td className="px-4 py-3 text-center text-green-600 font-semibold">{balance.remainingDays ?? (balance.allocatedDays - balance.takenDays)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="text-center text-gray-500 py-8">
                            {t("guard_module.no_leave_balances_found") || "No leave balances found."}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
