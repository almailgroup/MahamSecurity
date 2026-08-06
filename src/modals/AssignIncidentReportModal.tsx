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

const isRolePermissionDenied = (role: RoleOption) => {
    if (role.hasIncidentReportPermission !== undefined) {
        return role.hasIncidentReportPermission === false;
    }
    return role.hasSupportPermission === false;
};


const AssignIncidentReportModal: FC<Props> = ({ open, close, report, t }) => {
    const queryClient = useQueryClient();
    const [assignToRoleId, setAssignToRoleId] = useState("");
    const [assignToUserIds, setAssignToUserIds] = useState<string[]>([]);
    const [assignmentNotes, setAssignmentNotes] = useState("");
    const prevOpenRef = useRef(false);

    const { data: rolesResponse, refetch: refetchRoles } = useQuery(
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

    const roles = useMemo(() => (rolesResponse ?? []) as RoleOption[], [rolesResponse]);
    const rolesLoaded = rolesResponse !== undefined;

    const selectedRole = roles.find((role) => role._id == assignToRoleId);
    const isSelectedRoleInvalid = !!(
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
            enabled: open && !!assignToRoleId && rolesLoaded && !isSelectedRoleInvalid,
            refetchOnWindowFocus: false,
        }
    );

    const roleUsers = useMemo(
        () => (roleUsersResponse ?? []) as TicketRoleUserOption[],
        [roleUsersResponse]
    );

    const isInitialLoading = open && !rolesLoaded;

    useEffect(() => {
        // Only run when modal transitions from closed to open
        if (open && !prevOpenRef.current) {
            console.log("[Modal Open] report:", report);
            console.log("[Modal Open] rolesLoaded:", rolesLoaded);
            console.log("[Modal Open] roles.length:", roles.length);
            
            // Reset form fields
            setAssignmentNotes("");
            setAssignToUserIds(report?.assignedTo ?? []);
            setAssignToRoleId(report?.assignedToRoleId ?? "");
            
            // Auto-select first valid role if no pre-filled role
            if (!report?.assignedToRoleId && rolesLoaded && roles.length > 0) {
                const firstValidRole = roles.find((role) => !isRolePermissionDenied(role));
                console.log("[Auto-select] firstValidRole:", firstValidRole);
                if (firstValidRole) {
                    setAssignToRoleId(firstValidRole._id);
                    console.log("[Auto-select] Set roleId:", firstValidRole._id);
                }
            }
        }
        
        prevOpenRef.current = open;
    }, [open, report, rolesLoaded, roles]);

    const handleRoleChange = (roleId: string) => {
        setAssignToRoleId(roleId);
        setAssignToUserIds([]);
    };

    const handleClose = () => {
        setAssignToRoleId("");
        setAssignToUserIds([]);
        setAssignmentNotes("");
        close();
    };

    const { mutateAsync: assignReport, isLoading: isAssigning } = useMutation(
        async (payload: any) => assignIncidentReportApi(payload),
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    handleApiError(data?.error);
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
        rolesLoaded &&
        assignToRoleId &&
        roleUsersResponse !== undefined &&
        roleUsers.length === 0 &&
        !isFetchingUsers &&
        !isSelectedRoleInvalid
    );

    const handleSubmit = async () => {
        if (!report) return;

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
                                        {t("ticket.select_incident_role_hint")}
                                    </p>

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
                                                                    {isRolePermissionDenied(role) ? (
                                                                        ` (${t("ticket.no_incident_permission")})`
                                                                    ) : null}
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
                                                {t("ticket.no_roles_found")}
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
                                                <>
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
                                                    {/* <p className="text-[10px] text-muted-foreground mt-1">
                                                        {t("ticket.admin_multi_user_assignment_hint")}
                                                    </p> */}
                                                </>
                                            ) : (
                                                <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs mt-1">
                                                    {t("ticket.no_users_for_role_warning")}
                                                </div>
                                            )}
                                        </div>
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
                                    hasNoUsersForRole ||
                                    isSelectedRoleInvalid ||
                                    !assignToRoleId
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
