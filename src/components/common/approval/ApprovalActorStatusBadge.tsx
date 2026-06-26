"use client";

import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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

    if (!tooltip) {
        return badge;
    }

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <span className="inline-flex cursor-pointer">{badge}</span>
            </TooltipTrigger>
            <TooltipContent>
                <p>{tooltip}</p>
            </TooltipContent>
        </Tooltip>
    );
}
