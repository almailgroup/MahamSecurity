"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Mail, Phone, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Loading from "../loader";
import { handleApiError } from "@/lib/validation";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import {
    getPayrollSalaryHistory,
    type SalaryHistoryEmployee,
    type SalaryHistoryRecord,
} from "@/actions/payrollAction";
import SalaryHistoryTimeline from "./SalaryHistoryTimeline";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import PaginationCard from "@/components/common/PaginationCard";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const SalaryHistoryPage = ({ t }: { t: (key: string) => string }) => {
    const { navigateTo } = useAppNavigation();
    const params = useParams() as { lng: string };
    const { lng } = params;
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const guardId = searchParams.get("guardId") || "";

    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);

    const { data, isFetching, isError, error, refetch } = useQuery(
        useMemo(
            () => ["payroll-salary-history", guardId, currentPage, limit],
            [guardId, currentPage, limit]
        ),
        async () => {
            if (!guardId) {
                return {
                    employee: null as SalaryHistoryEmployee | null,
                    records: [] as SalaryHistoryRecord[],
                };
            }
            const response = await getPayrollSalaryHistory({
                guardId,
                page: currentPage,
                limit,
            });
            if (response?.status === 2) {
                handleApiError(response);
                throw new Error(response?.error?.error || t("payroll.salary_history.load_failed"));
            }
            setTotal(response?.meta?.total ?? 0);
            return {
                employee: (response?.data?.employee ?? null) as SalaryHistoryEmployee | null,
                records: (response?.data?.records ?? []) as SalaryHistoryRecord[],
            };
        },
        {
            enabled: !!guardId,
            refetchOnWindowFocus: false,
            retry: false,
        }
    );

    const employee = data?.employee;
    const records = data?.records ?? [];
    const totalPages = Math.max(1, Math.ceil((total || 0) / limit) || 1);

    const handleBack = () => {
        navigateTo("payroll/list");
    };

    if (!guardId) {
        return (
            <Card>
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                    {t("payroll.salary_history.missing_employee")}
                    <div className="mt-4">
                        <Button variant="outline" size="sm" onClick={handleBack}>
                            <ArrowLeft className="me-1 size-4" />
                            {t("general_module.back")}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
                <Button variant="outline" size="sm" onClick={handleBack}>
                    <ArrowLeft className="me-1 size-4" />
                    {t("general_module.back")}
                </Button>
            </div>

            <Card>
                <CardHeader className="border-b pb-4">
                    {isFetching && !employee ? (
                        <div className="flex items-center gap-3">
                            <div className="size-14 animate-pulse rounded-full bg-muted" />
                            <div className="space-y-2">
                                <div className="h-4 w-40 animate-pulse rounded bg-muted" />
                                <div className="h-3 w-56 animate-pulse rounded bg-muted" />
                            </div>
                        </div>
                    ) : employee ? (
                        <div className="flex flex-wrap items-center gap-4">
                            <Avatar className="size-14 border">
                                {employee.profileImage && employee.profileImage !== "null" ? (
                                    <AvatarImage
                                        src={`${BASE_URL}/${employee.profileImage}`}
                                        alt={employee.name || ""}
                                    />
                                ) : null}
                                <AvatarFallback className="bg-primary/10 text-primary">
                                    {(employee.name?.charAt(0) || "E").toUpperCase()}
                                </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center gap-2">
                                    <User className="size-4 shrink-0 text-muted-foreground" />
                                    <TableTruncatedCell
                                        value={employee.name}
                                        className="text-lg font-semibold text-foreground"
                                    />
                                </div>
                                {employee.email ? (
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <Mail className="size-3.5 shrink-0" />
                                        <TableTruncatedCell value={employee.email} />
                                    </div>
                                ) : null}
                                {employee.mobile ? (
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <Phone className="size-3.5 shrink-0" />
                                        <span>{employee.mobile}</span>
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            {t("payroll.salary_history.employee_unavailable")}
                        </p>
                    )}
                </CardHeader>

                <CardContent className="pt-6">
                    {isFetching && !records.length ? (
                        <div className="flex justify-center py-16">
                            <Loading />
                        </div>
                    ) : isError ? (
                        <div className="py-12 text-center">
                            <p className="text-sm text-destructive">
                                {(error as Error)?.message || t("payroll.salary_history.load_failed")}
                            </p>
                            <Button
                                variant="outline"
                                size="sm"
                                className="mt-4"
                                onClick={() => refetch()}
                            >
                                {t("payroll.salary_history.retry")}
                            </Button>
                        </div>
                    ) : (
                        <>
                            <SalaryHistoryTimeline records={records} t={t} />

                            {total > 0 && (
                                <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t pt-4 sm:flex-row">
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <span>{t("common.rows_per_page")}</span>
                                        <Select
                                            value={String(limit)}
                                            onValueChange={(value) => {
                                                setLimit(Number(value));
                                                setCurrentPage(1);
                                            }}
                                        >
                                            <SelectTrigger className="h-8 w-[80px]">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {[5, 10, 20, 50].map((size) => (
                                                    <SelectItem key={size} value={String(size)}>
                                                        {size}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {totalPages > 1 && (
                                        <PaginationCard
                                            totalCount={total}
                                            currentPage={currentPage}
                                            totalPages={totalPages}
                                            lng={lng}
                                            onPageChange={setCurrentPage}
                                        />
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </CardContent>
            </Card>
        </div>
    );
};

export default SalaryHistoryPage;
