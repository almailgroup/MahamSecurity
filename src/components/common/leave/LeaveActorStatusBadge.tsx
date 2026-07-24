"use client";

import { LeavePayload } from "@/actions/leaveAction";
import { Badge } from "@/components/ui/badge";
import { TapFriendlyTooltip } from "@/components/common/TapFriendlyTooltip";
import {
    getActorStatusLabel,
    getActorStatusVariant,
    getLeaveApprovalActorStatus,
    getLeaveCancelledBadgeLabel,
    getLeaveCancelledBadgeVariant,
    getLeaveCancelledByTooltip,
    getLeaveCompanyActionTooltip,
    getLeaveSiteActionTooltip,
    isLeaveCancelledRow,
} from "@/helpers/leaveApprovalStatusHelper";

type LeaveActorStatusBadgeProps = {
    row: LeavePayload;
    column: "site" | "company";
    t: (key: string, options?: Record<string, string>) => string;
};

export default function LeaveActorStatusBadge({ row, column, t }: LeaveActorStatusBadgeProps) {
    if (isLeaveCancelledRow(row)) {
        const tooltip = getLeaveCancelledByTooltip(row, t);
        const badge = (
            <Badge variant={getLeaveCancelledBadgeVariant() as any}>
                {getLeaveCancelledBadgeLabel(t)}
            </Badge>
        );

        return <TapFriendlyTooltip content={tooltip}>{badge}</TapFriendlyTooltip>;
    }

    const { siteStatus, companyStatus } = getLeaveApprovalActorStatus(row);
    const status = column === "site" ? siteStatus : companyStatus;
    const tooltip =
        column === "site"
            ? getLeaveSiteActionTooltip(row, t)
            : getLeaveCompanyActionTooltip(row, t);

    const badge = (
        <Badge variant={getActorStatusVariant(status) as any}>
            {getActorStatusLabel(status, t)}
        </Badge>
    );

    return <TapFriendlyTooltip content={tooltip}>{badge}</TapFriendlyTooltip>;
}
