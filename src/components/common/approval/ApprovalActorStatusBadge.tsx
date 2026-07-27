"use client";

import { Badge } from "@/components/ui/badge";
import { TapFriendlyTooltip } from "@/components/common/TapFriendlyTooltip";
import { getActorStatusLabel, getActorStatusVariant } from "@/helpers/attendanceApprovalStatusHelper";

type ApprovalActorStatusBadgeProps = {
    status: number;
    tooltip?: string | null;
    t: (key: string, options?: Record<string, string>) => string;
    label?: string;
};

export default function ApprovalActorStatusBadge({
    status,
    tooltip,
    t,
    label,
}: ApprovalActorStatusBadgeProps) {
    const badge = (
        <Badge variant={getActorStatusVariant(status) as any}>
            {label ?? getActorStatusLabel(status, t)}
        </Badge>
    );

    return <TapFriendlyTooltip content={tooltip}>{badge}</TapFriendlyTooltip>;
}
