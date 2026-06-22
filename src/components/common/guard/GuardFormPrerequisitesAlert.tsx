"use client";

import { AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { GuardFormPrerequisiteKey } from "@/components/common/guard/useGuardFormPrerequisites";

type GuardFormPrerequisitesAlertProps = {
    t: (key: string) => string;
    missing: GuardFormPrerequisiteKey[];
};

const missingItemKeyMap: Record<GuardFormPrerequisiteKey, string> = {
    employeeType: "guard_module.prerequisites_missing_employee_type",
    site: "guard_module.prerequisites_missing_site",
    leavePolicy: "guard_module.prerequisites_missing_leave_policy",
};

export const GuardFormPrerequisitesAlert = ({ t, missing }: GuardFormPrerequisitesAlertProps) => (
    <Card className="mb-6">
        <CardHeader>
            <div className="flex items-center gap-2 text-amber-700">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <h2 className="text-lg font-semibold">{t("guard_module.prerequisites_missing_title")}</h2>
            </div>
        </CardHeader>
        <CardContent>
            <ul className="list-disc ps-5 space-y-1 text-sm text-muted-foreground">
                {missing.map((item) => (
                    <li key={item}>{t(missingItemKeyMap[item])}</li>
                ))}
            </ul>
        </CardContent>
    </Card>
);
