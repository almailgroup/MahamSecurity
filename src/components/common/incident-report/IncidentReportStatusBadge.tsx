"use client";

import { Badge } from "@/components/ui/badge";
import type { IncidentReportResponse } from "@/actions/incidentReportTypes";
import { getIncidentReportResponseStatusInfo } from "./incidentReportStatus";

interface IncidentReportStatusBadgeProps {
    response?: IncidentReportResponse;
    t: (key: string) => string;
}

const IncidentReportStatusBadge = ({ response, t }: IncidentReportStatusBadgeProps) => {
    const statusInfo = getIncidentReportResponseStatusInfo(response, t);

    return <Badge variant={statusInfo.variants as any}>{statusInfo.label}</Badge>;
};

export default IncidentReportStatusBadge;
