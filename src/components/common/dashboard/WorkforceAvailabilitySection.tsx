"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import GuardAvailabilityTable from "@/components/common/dashboard/GuardAvailabilityTable";
import UnassignedSiteManagements from "@/components/common/dashboard/UnassignedSiteManagements";

type WorkforceAvailabilitySectionProps = {
    t: (key: string, options?: Record<string, string | number>) => string;
    lng: string;
    tableClass?: string;
    showAvailability: boolean;
    showUnassigned: boolean;
};

const WorkforceAvailabilitySection = ({
    t,
    lng,
    tableClass,
    showAvailability,
    showUnassigned,
}: WorkforceAvailabilitySectionProps) => {
    const [open, setOpen] = useState(false);
    const [hasOpened, setHasOpened] = useState(false);

    const toggle = () => {
        setOpen((current) => {
            const next = !current;
            if (next) setHasOpened(true);
            return next;
        });
    };

    return (
        <Card className="mb-6">
            <CardHeader className={cn("p-0", !open && "border-b-0")}>
                <button
                    type="button"
                    onClick={toggle}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left xl:px-6 xl:py-6"
                >
                    <span className="text-2xl font-semibold leading-none text-secondary dark:text-white/80">
                        {t("dashboard.workforce_availability")}
                    </span>
                    <ChevronDown
                        className={cn("h-5 w-5 shrink-0 transition-transform", open && "rotate-180")}
                        aria-hidden
                    />
                </button>
            </CardHeader>
            {hasOpened ? (
                <CardContent className={cn("flex flex-col gap-6 pt-0", !open && "hidden")}>
                    {showAvailability ? (
                        <>
                            <GuardAvailabilityTable t={t} lng={lng} tableClass={tableClass} />
                            <GuardAvailabilityTable
                                t={t}
                                lng={lng}
                                workforce="siteSupervisor"
                                tableClass={tableClass}
                            />
                        </>
                    ) : null}
                    {showUnassigned ? (
                        <>
                            <UnassignedSiteManagements
                                t={t}
                                lng={lng}
                                tableClass={tableClass}
                                variant="employee"
                            />
                            <UnassignedSiteManagements t={t} lng={lng} tableClass={tableClass} />
                        </>
                    ) : null}
                </CardContent>
            ) : null}
        </Card>
    );
};

export default WorkforceAvailabilitySection;
