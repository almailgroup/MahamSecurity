"use client";

import type { ReactNode } from "react";

interface IncidentReportDetailRowProps {
    label: string;
    children: ReactNode;
}

const IncidentReportDetailRow = ({ label, children }: IncidentReportDetailRowProps) => (
    <div className="flex flex-col gap-1 py-3 border-b border-border/50 last:border-0 sm:flex-row sm:gap-4">
        <p className="text-sm font-medium text-muted-foreground sm:w-[38%] sm:shrink-0">{label}</p>
        <div className="text-sm text-foreground whitespace-pre-wrap break-words sm:flex-1">{children}</div>
    </div>
);

export default IncidentReportDetailRow;
