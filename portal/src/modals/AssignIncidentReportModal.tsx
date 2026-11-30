"use client";

import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";
import { type FC, useEffect, useMemo, useState, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ModalLoader } from "@/components/common/loader2";
import { MultiSelect } from "@/components/ui/multi-select";
import { handleApiError } from "@/lib/validation";
import {
    fetchIncidentReportRoles,
    fetchIncidentReportRoleUsers,
    assignIncidentReportApi,
} from "@/actions/incidentReportAction";
import type { TicketRoleUserOption } from "@/actions/supportTicketAction";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import { UserType } from "@/actions/clientCommon";
import { sitesList } from "@/actions/siteAction";

interface Props {
    open: boolean;
    close: () => void;
    report: IncidentReportPayload | null;
    t: (key: string) => string;
}

type RoleOption = {
    _id: string;
    roleName: string;
    roleCode?: string;
    hasSupportPermission?: boolean;
    hasIncidentReportPermission?: boolean;
};

const ASSIGN_TYPE_ROLE = UserType.COMPANY_ROLE;
const ASSIGN_TYPE_SITE_MANAGEMENT = UserType.SITE_MANAGEMENT;

const isRolePermissionDenied = (role: RoleOption) => {
    if (role.hasIncidentReportPermission !== undefined) {
        return role.hasIncidentReportPermission === false;
    }
    return role.hasSupportPermission === false;
};

const resolveReportSiteId = (report: IncidentReportPayload | null) => {
    if (!report) return "";
    if (typeof report.siteManagementId === "string") return report.siteManagementId;
    if (report.siteManagementId && typeof report.siteManagementId === "object") {
        return report.siteManagementId._id || "";
    }
    return report.site?._id || report.siteId?._id || "";
};

const resolveReportSiteName = (report: IncidentReportPayload | null) => {
    if (!report) return "";
    if (typeof report.siteManagementId === "object" && report.siteManagementId?.name) {
        return report.siteManagementId.name;
    }
    return report.site?.name || report.siteId?.name || "";
};

const AssignIncidentReportModal: FC<Props> = ({ open, close, report, t }) => {
    const queryClient = useQueryClient();
    const [assignType, setAssignType] = useState(String(ASSIGN_TYPE_ROLE));
    const [assignToRoleId, setAssignToRoleId] = useState("");
    const [assignToUserIds, setAssignToUserIds] = useState<string[]>([]);
    const [assignToSiteManagementId, setAssignToSiteManagementId] = useState("");
    const [assignmentNotes, setAssignmentNotes] = useState("");
    const prevOpenRef = useRef(false);

    // Site Management–created incidents cannot be re-assigned to Site Management (self-assign).
    const isCreatedBySiteManagement =
        Number(report?.createdByType) === UserType.SITE_MANAGEMENT;
    const canAssignToSiteManagement = !isCreatedBySiteManagement;
    const isSiteAssignment =
        canAssignToSiteManagement && Number(assignType) === ASSIGN_TYPE_SITE_MANAGEMENT;
    const knownSiteId = resolveReportSiteId(report);
    const knownSiteName = resolveReportSiteName(report);

    const { data: rolesResponse } = useQuery(
        ["incident-report-assign-roles"],
        async () => {
            const response = await fetchIncidentReportRoles();
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return response.data ?? [];
        },
        { enabled: open, refetchOnWindowFocus: false, refetchOnMount: true }
    );

    const roles = useMemo(
        () =>
            ((rolesResponse ?? []) as RoleOption[]).filter(
                (role) => !isRolePermissionDenied(role)
            ),
        [rolesResponse]
    );
    const rolesLoaded = rolesResponse !== undefined;

    const selectedRole = roles.find((role) => role._id == assignToRoleId);
    const isSelectedRoleInvalid = !!(
        !isSiteAssignment &&
        rolesLoaded &&
        assignToRoleId &&
        selectedRole &&
        isRolePermissionDenied(selectedRole)
    );

    const { data: roleUsersResponse, isFetching: isFetchingUsers } = useQuery(
        ["incident-report-assign-role-users", assignToRoleId],
        async () => {
            const response = await fetchIncidentReportRoleUsers(assignToRoleId);
            if (response?.status === 2) {
                return [];
            }
            return response.data ?? [];
        },
        {
            enabled: open && !isSiteAssignment && !!assignToRoleId && rolesLoaded && !isSelectedRoleInvalid,
            refetchOnWindowFocus: false,
        }
    );

    const roleUsers = useMemo(
        () => (roleUsersResponse ?? []) as TicketRoleUserOption[],
        [roleUsersResponse]
    );

    const needsSitePicker = open && isSiteAssignment && !knownSiteId;
    const { data: sitesResponse, isFetching: isFetchingSites } = useQuery(
        ["incident-report-assign-sites"],
        async () => {
            const response = await sitesList({ isActive: "1", isPermission: true });
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return Array.isArray(response?.data) ? response.data : [];
        },
        { enabled: needsSitePicker, refetchOnWindowFocus: false }
    );
    const siteOptions = (sitesResponse ?? []) as { _id: string; name?: string }[];

    const openingAsSite = Number(report?.assignType) === ASSIGN_TYPE_SITE_MANAGEMENT;
    const isInitialLoading = open && !rolesLoaded && !openingAsSite && !isSiteAssignment;

    useEffect(() => {
        if (!open) {
            prevOpenRef.current = false;
            return;
        }
        if (prevOpenRef.current) return;

        // Never default SM-created reports to Site Management assignment.
        const nextType =
            openingAsSite && canAssignToSiteManagement
                ? String(ASSIGN_TYPE_SITE_MANAGEMENT)
                : String(ASSIGN_TYPE_ROLE);
        if (nextType === String(ASSIGN_TYPE_ROLE) && !rolesLoaded) return;

        setAssignType(nextType);
        setAssignmentNotes("");
        setAssignToSiteManagementId(resolveReportSiteId(report));
        if (nextType === String(ASSIGN_TYPE_ROLE)) {
            setAssignToUserIds(report?.assignedTo ?? []);
            const assignedRoleId = report?.assignedToRoleId ?? "";
            const assignedRoleIsAllowed = roles.some((role) => role._id === assignedRoleId);
            setAssignToRoleId(
                assignedRoleIsAllowed ? assignedRoleId : roles[0]?._id ?? ""
            );
        } else {
            setAssignToRoleId("");
            setAssignToUserIds([]);
        }
        prevOpenRef.current = true;
    }, [open, report, rolesLoaded, roles, openingAsSite, canAssignToSiteManagement]);

    useEffect(() => {
        if (!open || canAssignToSiteManagement) return;
        if (Number(assignType) !== ASSIGN_TYPE_SITE_MANAGEMENT) return;
        setAssignType(String(ASSIGN_TYPE_ROLE));
        setAssignToSiteManagementId("");
        setAssignToRoleId(roles[0]?._id ?? "");
        setAssignToUserIds([]);
    }, [open, canAssignToSiteManagement, assignType, roles]);

    const handleRoleChange = (roleId: string) => {
        setAssignToRoleId(roleId);
        setAssignToUserIds([]);
    };

    const handleAssignTypeChange = (value: string) => {
        if (
            value === String(ASSIGN_TYPE_SITE_MANAGEMENT) &&
            !canAssignToSiteManagement
        ) {
            return;
        }
        setAssignType(value);
        if (value === String(ASSIGN_TYPE_SITE_MANAGEMENT)) {
            setAssignToRoleId("");
            setAssignToUserIds([]);
            setAssignToSiteManagementId(resolveReportSiteId(report));
            return;
        }
        setAssignToSiteManagementId("");
        setAssignToRoleId(roles[0]?._id ?? "");
        setAssignToUserIds([]);
    };

    const handleClose = () => {
        setAssignType(String(ASSIGN_TYPE_ROLE));
        setAssignToRoleId("");
        setAssignToUserIds([]);
        setAssignToSiteManagementId("");
        setAssignmentNotes("");
        close();
    };

    const { mutateAsync: assignReport, isLoading: isAssigning } = useMutation(
        async (payload: any) => assignIncidentReportApi(payload),
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    const payload = data?.error?.error ?? data?.error;
                    const message =
                        typeof payload === "string"
                            ? payload
                            : payload && typeof payload === "object"
                              ? Object.values(payload).find((value) => typeof value === "string")
                              : "";
                    toast.error(
                        typeof message === "string" && message
                            ? message
                            : t("common.something_went_wrong") || "Something went wrong! Please try again."
                    );
                    return;
                }
                toast.success(data?.message || t("ticket.assign_success") || "Assigned successfully");
                queryClient.invalidateQueries(["incident-reports-list"]);
                queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                queryClient.invalidateQueries(["todayAttendanceSummary"]);
                handleClose();
            },
            onError: () => {
                toast.error(t("ticket.assign_failed") || "Failed to assign");
            },
        }
    );

    const hasNoUsersForRole = !!(
        !isSiteAssignment &&
        rolesLoaded &&
        assignToRoleId &&
        roleUsersResponse !== undefined &&
        roleUsers.length === 0 &&
        !isFetchingUsers &&
        !isSelectedRoleInvalid
    );

    const selectedSiteId = knownSiteId || assignToSiteManagementId;

    const handleSubmit = async () => {
        if (!report) return;

        if (isSiteAssignment) {
            if (!selectedSiteId) {
                toast.error(
                    t("ticket.incident_site_management_required") ||
                        "Please select a site management."
                );
                return;
            }
            await assignReport({
                incidentReportId: report._id,
                assignType: ASSIGN_TYPE_SITE_MANAGEMENT,
                assignToSiteManagementId: selectedSiteId,
                assignmentNotes: assignmentNotes.trim() || undefined,
            });
            return;
        }

        if (!assignToRoleId) {
            toast.error(t("ticket.assign_role_required"));
            return;
        }

        if (isSelectedRoleInvalid) return;

        if (hasNoUsersForRole) {
            toast.error(t("ticket.no_users_for_role_warning"));
            return;
        }

        await assignReport({
            incidentReportId: report._id,
            assignType: ASSIGN_TYPE_ROLE,
            assignToRoleId,
            roleCode: selectedRole?.roleName,
            assignToUserIds,
            assignmentNotes: assignmentNotes.trim() || undefined,
        });
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t("ticket.assign_incident_report")}</DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <div className="flex flex-col">
                        <div className="px-6 pt-5 pb-4 space-y-4">
                            {isInitialLoading ? (
                                <ModalLoader />
                            ) : (
                                <>
                                    <p className="text-sm text-muted-foreground">
                                        {isSiteAssignment
                                            ? t("ticket.incident_assign_site_hint") ||
                                              "This incident will be assigned to its site management. The pending count moves to that site management panel."
                                            : canAssignToSiteManagement
                                              ? t("ticket.incident_assign_type_hint") ||
                                                "Assign this incident to a company role or to site management."
                                              : t("ticket.incident_assign_role_only_hint") ||
                                                "Assign this site management incident to a company role."}
                                    </p>

                                    <div>
                                        <label className="block text-sm font-medium mb-2">
                                            {t("ticket.assign_type") || "Assignment Type"}{" "}
                                            <span className="text-red-500">*</span>
                                        </label>
                                        <Select value={assignType} onValueChange={handleAssignTypeChange}>
                                            <SelectTrigger>
                                                <SelectValue
                                                    placeholder={
                                                        t("ticket.select_assign_type") ||
                                                        "Select assignment type"
                                                    }
                                                />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value={String(ASSIGN_TYPE_ROLE)}>
                                                        {t("ticket.assign_to_role") || "Company Role"}
                                                    </SelectItem>
                                                    {canAssignToSiteManagement && (
                                                        <SelectItem
                                                            value={String(ASSIGN_TYPE_SITE_MANAGEMENT)}
                                                        >
                                                            {t("site.site_management") ||
                                                                "Site Management"}
                                                        </SelectItem>
                                                    )}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {isSiteAssignment ? (
                                        <div>
                                            <label className="block text-sm font-medium mb-2">
                                                {t("ticket.select_site_management") || "Select Site Management"}{" "}
                                                <span className="text-red-500">*</span>
                                            </label>
                                            {knownSiteId ? (
                                                <div className="rounded-md border border-border/50 bg-muted/30 px-3 py-2.5 text-sm">
                                                    {knownSiteName || knownSiteId}
                                                </div>
                                            ) : isFetchingSites || sitesResponse === undefined ? (
                                                <div className="flex items-center gap-2 rounded-md border border-border/50 bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
                                                    <Loader className="h-4 w-4 shrink-0 animate-spin" />
                                                    <span>{t("common.loading") || "Loading..."}</span>
                                                </div>
                                            ) : siteOptions.length > 0 ? (
                                                <Select
                                                    value={assignToSiteManagementId}
                                                    onValueChange={setAssignToSiteManagementId}
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue
                                                            placeholder={
                                                                t("ticket.select_site_management") ||
                                                                "Select Site Management"
                                                            }
                                                        />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectGroup>
                                                            {siteOptions.map((site) => (
                                                                <SelectItem key={site._id} value={site._id}>
                                                                    {site.name || site._id}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectGroup>
                                                    </SelectContent>
                                                </Select>
                                            ) : (
                                                <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs">
                                                    {t("ticket.incident_site_management_required") ||
                                                        "Please select a site management."}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <>
                                            <div>
                                                <label className="block text-sm font-medium mb-2">
                                                    {t("ticket.assign_to_role_label")}{" "}
                                                    <span className="text-red-500">*</span>
                                                </label>
                                                {!rolesLoaded ? (
                                                    <Loader className="h-5 w-5 animate-spin text-muted-foreground" />
                                                ) : roles.length > 0 ? (
                                                    <>
                                                        <Select
                                                            value={assignToRoleId}
                                                            onValueChange={handleRoleChange}
                                                        >
                                                            <SelectTrigger>
                                                                <SelectValue
                                                                    placeholder={t("ticket.select_role")}
                                                                />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectGroup>
                                                                    {roles.map((role) => (
                                                                        <SelectItem
                                                                            key={role._id}
                                                                            value={role._id}
                                                                        >
                                                                            {role.roleName}
                                                                        </SelectItem>
                                                                    ))}
                                                                </SelectGroup>
                                                            </SelectContent>
                                                        </Select>
                                                        {isSelectedRoleInvalid && (
                                                            <p className="text-red-500 text-xs mt-1">
                                                                {t("ticket.role_no_incident_permission_warning")}
                                                            </p>
                                                        )}
                                                    </>
                                                ) : (
                                                    <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs">
                                                        {t("ticket.no_incident_roles_available")}
                                                    </div>
                                                )}
                                            </div>

                                            {assignToRoleId && !isSelectedRoleInvalid && (
                                                <div>
                                                    <label className="block text-sm font-medium mb-2">
                                                        {t("ticket.assign_to_users_label")}
                                                    </label>
                                                    {isFetchingUsers || roleUsersResponse === undefined ? (
                                                        <div className="flex items-center gap-2 rounded-md border border-border/50 bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
                                                            <Loader className="h-4 w-4 shrink-0 animate-spin" />
                                                            <span>{t("ticket.fetching_role_users")}</span>
                                                        </div>
                                                    ) : roleUsers.length > 0 ? (
                                                        <MultiSelect
                                                            options={roleUsers.map((u) => ({
                                                                _id: u._id,
                                                                title: u.name,
                                                            }))}
                                                            value={assignToUserIds}
                                                            onChange={setAssignToUserIds}
                                                            placeholder={t(
                                                                "ticket.select_specific_users_placeholder"
                                                            )}
                                                        />
                                                    ) : (
                                                        <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs mt-1">
                                                            {t("ticket.no_users_for_role_warning")}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </>
                                    )}

                                    <div>
                                        <label className="block text-sm font-medium mb-2">
                                            {t("ticket.assignment_notes")}
                                        </label>
                                        <Textarea
                                            value={assignmentNotes}
                                            onChange={(e) => setAssignmentNotes(e.target.value)}
                                            placeholder={t("ticket.enter_assignment_notes")}
                                            rows={3}
                                            className="resize-none"
                                        />
                                    </div>
                                </>
                            )}
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={handleClose}>
                                {t("common.cancel")}
                            </Button>
                            <Button
                                type="button"
                                onClick={handleSubmit}
                                disabled={
                                    isAssigning ||
                                    isInitialLoading ||
                                    (isSiteAssignment
                                        ? !selectedSiteId || isFetchingSites
                                        : hasNoUsersForRole ||
                                          isSelectedRoleInvalid ||
                                          !assignToRoleId)
                                }
                            >
                                {isAssigning ? (
                                    <Loader className="w-4 h-4 animate-spin" />
                                ) : (
                                    t("ticket.assign_incident_report")
                                )}
                            </Button>
                        </DialogFooter>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default AssignIncidentReportModal;
