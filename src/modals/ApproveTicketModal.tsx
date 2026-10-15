"use client";

import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";
import { type FC, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ModalLoader } from "@/components/common/loader2";
import {
    approveSupportTicket,
    assignSupportTicket,
    fetchGuardDefaultSite,
    fetchSupportTicketRoleUsers,
    fetchSupportTicketRoles,
    ticketDetails,
    type ApproveTicketPayload,
    type AssignTicketPayload,
    type TicketDetailsPayload,
    type TicketRoleUserOption,
} from "@/actions/supportTicketAction";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { MultiSelect } from "@/components/ui/multi-select";
import { UserType } from "@/actions/clientCommon";
import { handleApiError } from "@/lib/validation";

interface Props {
    open: boolean;
    close: () => void;
    ticket: TicketDetailsPayload | null;
    t: (key: string) => string;
    listQueryKey: string;
}

const ASSIGN_TYPE_ROLE = UserType.COMPANY_ROLE;
const ASSIGN_TYPE_SITE_SUPERVISOR = UserType.SITE_SUPERVISOR;
const ASSIGN_TYPE_SITE_MANAGER = UserType.SITE_MANAGEMENT;

type RoleOption = { _id: string; roleName: string; hasSupportPermission?: boolean };

const extractApiErrorMessage = (error: unknown): string => {
    if (typeof error === "string") return error;
    if (error && typeof error === "object") {
        const record = error as { error?: unknown; message?: unknown };
        if (typeof record.error === "string") return record.error;
        if (record.error && typeof record.error === "object") {
            const nested = record.error as { error?: unknown; message?: unknown };
            if (typeof nested.error === "string") return nested.error;
            if (typeof nested.message === "string") return nested.message;
        }
        if (typeof record.message === "string") return record.message;
    }
    return "";
};

const isSupportRolePermissionError = (error: unknown) =>
    /support permission|support ticket permission/i.test(extractApiErrorMessage(error));

const resolveDefaultRoleId = (
    ticket: TicketDetailsPayload | null | undefined,
    roles: RoleOption[]
): string => {
    if (!ticket) return "";
    if (ticket.assignToRoleId) return String(ticket.assignToRoleId);
    if (ticket.assignToRoleData?.roleName) {
        const matchedRole = roles.find((role) => role.roleName === ticket.assignToRoleData?.roleName);
        if (matchedRole) return matchedRole._id;
    }
    return "";
};

const ApproveTicketModal: FC<Props> = ({ open, close, ticket, t, listQueryKey }) => {
    const queryClient = useQueryClient();
    const [assignType, setAssignType] = useState<string>(String(ASSIGN_TYPE_ROLE));
    const [assignToRoleId, setAssignToRoleId] = useState("");
    const [assignToUserIds, setAssignToUserIds] = useState<string[]>([]);
    const [defaultSite, setDefaultSite] = useState<{ _id: string; name: string } | null>(null);
    const [siteOptions, setSiteOptions] = useState<{ _id: string; name: string }[]>([]);
    const [supervisorOptions, setSupervisorOptions] = useState<{ _id: string; name: string }[]>([]);
    const [selectedSiteId, setSelectedSiteId] = useState("");
    const [selectedSupervisorId, setSelectedSupervisorId] = useState("");
    const [assignmentNotes, setAssignmentNotes] = useState("");
    const isSiteManagementTicket = ticket?.userType === UserType.SITE_MANAGEMENT;
    const isSiteSupervisorTicket = ticket?.userType === UserType.SITE_SUPERVISOR;
    const isGuardTicket = ticket?.userType === UserType.GUARD;
    const isSiteTicket = isSiteManagementTicket || isSiteSupervisorTicket;
    const isAssigningSiteManager = Number(assignType) === ASSIGN_TYPE_SITE_MANAGER;
    const isAssigningSiteSupervisor = Number(assignType) === ASSIGN_TYPE_SITE_SUPERVISOR;

    const { data: ticketDetailsResponse, isFetching: isLoadingTicket } = useQuery(
        ["approve-ticket-details", ticket?.ticketId],
        async () => {
            const response = await ticketDetails(ticket!.ticketId);
            if (response?.status === 2) {
                handleApiError(response);
                return null;
            }
            return response.data as TicketDetailsPayload;
        },
        { enabled: open && !!ticket?.ticketId, refetchOnWindowFocus: false }
    );

    const activeTicket = ticketDetailsResponse ?? ticket;

    const { data: rolesResponse } = useQuery(
        ["support-ticket-roles"],
        async () => {
            const response = await fetchSupportTicketRoles();
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return response.data ?? [];
        },
        { enabled: open, refetchOnWindowFocus: false }
    );

    const roles = useMemo(
        () =>
            ((rolesResponse ?? []) as RoleOption[]).filter(
                (role) => role.hasSupportPermission !== false
            ),
        [rolesResponse]
    );
    const rolesLoaded = rolesResponse !== undefined;
    const isInitialLoading = isLoadingTicket || (open && !rolesLoaded);

    const isSiteAssignment =
        Number(assignType) === ASSIGN_TYPE_SITE_SUPERVISOR ||
        Number(assignType) === ASSIGN_TYPE_SITE_MANAGER;
    const needsRole = Number(assignType) === ASSIGN_TYPE_ROLE;
    const needsRoleUsers = open && !!assignToRoleId && !isSiteAssignment;

    const selectedRoleId = assignToRoleId || resolveDefaultRoleId(activeTicket, roles);
    const selectedRole = roles.find((role) => role._id === selectedRoleId);
    const isSelectedRoleInvalid = !!(
        needsRole &&
        rolesLoaded &&
        selectedRoleId &&
        !selectedRole
    );

    const { data: roleUsersResponse, isFetching: isFetchingUsers } = useQuery(
        ["support-ticket-role-users", assignToRoleId],
        async () => {
            const response = await fetchSupportTicketRoleUsers(assignToRoleId);
            if (response?.status === 2) {
                return [];
            }
            return response.data ?? [];
        },
        { enabled: needsRoleUsers && rolesLoaded && !isSelectedRoleInvalid, refetchOnWindowFocus: false }
    );

    const roleUsers = useMemo(
        () => (roleUsersResponse ?? []) as TicketRoleUserOption[],
        [roleUsersResponse]
    );

    const { isFetching: isLoadingDefaultSite } = useQuery(
        ["guard-default-site", activeTicket?.ticketId, assignType],
        async () => {
            const response = await fetchGuardDefaultSite(activeTicket!.ticketId);
            if (response?.status === 2) {
                handleApiError(response);
                setDefaultSite(null);
                setSiteOptions([]);
                setSupervisorOptions([]);
                setSelectedSiteId("");
                setSelectedSupervisorId("");
                return null;
            }
            const data = response.data as
                | {
                      _id: string;
                      name: string;
                      sites?: { _id: string; name: string }[];
                      supervisors?: { _id: string; name: string }[];
                  }
                | null;
            const sites = data?.sites?.length
                ? data.sites
                : data?._id
                  ? [{ _id: data._id, name: data.name }]
                  : [];
            const supervisors = data?.supervisors ?? [];
            setSiteOptions(sites);
            setSupervisorOptions(supervisors);
            setDefaultSite(data?._id ? { _id: data._id, name: data.name } : null);
            // Multiple options → require explicit choice (do not auto-pick the first).
            setSelectedSiteId(sites.length === 1 ? sites[0]._id : "");
            setSelectedSupervisorId(supervisors.length === 1 ? supervisors[0]._id : "");
            return data;
        },
        {
            enabled: open && !!activeTicket?.ticketId && isSiteAssignment,
            refetchOnWindowFocus: false,
        }
    );

    useEffect(() => {
        if (!open || !activeTicket) return;

        setAssignType(String(ASSIGN_TYPE_ROLE));
        setDefaultSite(null);
        setSiteOptions([]);
        setSupervisorOptions([]);
        setSelectedSiteId("");
        setSelectedSupervisorId("");
        setAssignmentNotes("");
        setAssignToUserIds(activeTicket.assignToUserIds ?? []);

        const defaultRoleId = resolveDefaultRoleId(activeTicket, roles);
        setAssignToRoleId(defaultRoleId);
    }, [
        open,
        activeTicket?.ticketId,
        activeTicket?.assignToRoleId,
        activeTicket?.assignToRoleData?.roleName,
        activeTicket?.assignToUserIds,
        roles,
    ]);

    useEffect(() => {
        if (!rolesLoaded || !assignToRoleId) return;
        if (!roles.some((role) => role._id === assignToRoleId)) {
            setAssignToRoleId("");
            setAssignToUserIds([]);
        }
    }, [rolesLoaded, roles, assignToRoleId]);

    const handleAssignTypeChange = (value: string) => {
        setAssignType(value);
        setAssignToUserIds([]);
        if (value === String(ASSIGN_TYPE_ROLE)) {
            const defaultRoleId = resolveDefaultRoleId(activeTicket, roles);
            if (defaultRoleId) setAssignToRoleId(defaultRoleId);
            setDefaultSite(null);
        }
        if (
            value === String(ASSIGN_TYPE_SITE_SUPERVISOR) ||
            value === String(ASSIGN_TYPE_SITE_MANAGER)
        ) {
            setDefaultSite(null);
            setSiteOptions([]);
            setSupervisorOptions([]);
            setSelectedSiteId("");
            setSelectedSupervisorId("");
        }
    };

    const handleRoleChange = (roleId: string) => {
        setAssignToRoleId(roleId);
        setAssignToUserIds([]);
    };

    const getSelectedRoleId = () => {
        if (assignToRoleId) return assignToRoleId;
        return resolveDefaultRoleId(activeTicket, roles);
    };

    const appendAssignToUserIds = (payload: ApproveTicketPayload | AssignTicketPayload) => {
        if (assignToUserIds.length) {
            payload.assignToUserIds = assignToUserIds;
        }
    };

    const { mutateAsync: approveTicket, isLoading } = useMutation(
        async (payload: ApproveTicketPayload) => approveSupportTicket(payload),
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    if (!isSupportRolePermissionError(data?.error)) {
                        handleApiError(data?.error);
                    }
                    return;
                }
                toast.success(data?.message || t("ticket.approve_success"));
                queryClient.invalidateQueries([listQueryKey]);
                queryClient.invalidateQueries(["ticketDetails", ticket?.ticketId || ticket?._id]);
                queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                queryClient.invalidateQueries(["todayAttendanceSummary"]);
                handleClose();
            },
            onError: () => {
                toast.error(t("ticket.approve_failed"));
            },
        }
    );

    const { mutateAsync: assignTicket, isLoading: isAssigning } = useMutation(
        async (payload: AssignTicketPayload) => assignSupportTicket(payload),
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    if (!isSupportRolePermissionError(data?.error)) {
                        handleApiError(data?.error);
                    }
                    return;
                }
                toast.success(data?.message || t("ticket.approve_success"));
                queryClient.invalidateQueries([listQueryKey]);
                queryClient.invalidateQueries(["ticketDetails", ticket?.ticketId || ticket?._id]);
                queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                queryClient.invalidateQueries(["todayAttendanceSummary"]);
                handleClose();
            },
            onError: () => {
                toast.error(t("ticket.approve_failed"));
            },
        }
    );

    const handleClose = () => {
        setAssignType(String(ASSIGN_TYPE_ROLE));
        setAssignToRoleId("");
        setAssignToUserIds([]);
        setDefaultSite(null);
        setSiteOptions([]);
        setSupervisorOptions([]);
        setSelectedSiteId("");
        setSelectedSupervisorId("");
        setAssignmentNotes("");
        close();
    };

    const hasNoUsersForRole = !!(
        needsRole &&
        rolesLoaded &&
        selectedRoleId &&
        roleUsersResponse !== undefined &&
        roleUsers.length === 0 &&
        !isFetchingUsers &&
        !isSelectedRoleInvalid
    );

    const isEscalated = activeTicket?.reviewStatus === 2;

    const buildAssignmentPayload = () => {
        const selectedAssignType = Number(assignType);
        const base = {
            ticketId: activeTicket!.ticketId,
            assignType: selectedAssignType,
            assignmentNotes: assignmentNotes.trim() || undefined,
        } as ApproveTicketPayload & AssignTicketPayload;

        if (selectedAssignType === ASSIGN_TYPE_ROLE) {
            const roleId = getSelectedRoleId();
            if (!roleId) {
                toast.error(t("ticket.assign_role_required"));
                return null;
            }
            base.assignTo = roleId;
            appendAssignToUserIds(base);
            return base;
        }

        // Site Supervisor / Site Manager — prefer explicit selection; backend resolves when omitted.
        if (selectedAssignType === ASSIGN_TYPE_SITE_SUPERVISOR) {
            const supervisorId = selectedSupervisorId || (supervisorOptions.length === 1 ? supervisorOptions[0]._id : "");
            if (!supervisorId) {
                toast.error(t("ticket.select_site_supervisor") || "Please select Site Supervisor.");
                return null;
            }
            base.assignTo = supervisorId;
            return base;
        }

        const siteAssigneeId = selectedSiteId || defaultSite?._id;
        if (isSiteSupervisorTicket && selectedAssignType === ASSIGN_TYPE_SITE_MANAGER && !siteAssigneeId) {
            toast.error(t("ticket.select_site_management") || "Please select Site Management.");
            return null;
        }
        if (siteAssigneeId) {
            base.assignTo = siteAssigneeId;
        }
        return base;
    };

    const handleSubmit = async () => {
        if (!activeTicket) return;

        if (isSelectedRoleInvalid) {
            return;
        }

        if (hasNoUsersForRole) {
            toast.error(t("ticket.no_users_for_role_warning"));
            return;
        }

        const payload = buildAssignmentPayload();
        if (!payload) return;

        if (isEscalated) {
            await assignTicket(payload);
        } else {
            await approveTicket(payload);
        }
    };

    const renderRoleSelect = () => {
        const labelAssignToSpecificUsers = t("ticket.assign_to_specific_users");
        const labelOptional = t("common.optional");
        const placeholderSelectUsers = t("ticket.select_specific_users_placeholder");
        const labelMultiUserHint = t("ticket.multi_user_assignment_hint");

        return (
            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium mb-2">
                        {t("ticket.assign_to_supervisor")} <span className="text-red-500">*</span>
                    </label>
                    {!rolesLoaded ? (
                        <Loader className="h-5 w-5 animate-spin text-muted-foreground" />
                    ) : roles.length > 0 ? (
                        <>
                            <Select value={assignToRoleId} onValueChange={handleRoleChange}>
                                <SelectTrigger>
                                    <SelectValue placeholder={t("ticket.select_supervisor_role")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        {roles.map((role) => (
                                            <SelectItem key={role._id} value={role._id}>
                                                {role.roleName}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                            {isSelectedRoleInvalid && (
                                <p className="text-red-500 text-xs mt-1">
                                    {t("ticket.role_no_support_permission_warning")}
                                </p>
                            )}
                        </>
                    ) : (
                        <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs">
                            {t("ticket.no_support_roles_available")}
                        </div>
                    )}
                </div>
                {assignToRoleId && !isSelectedRoleInvalid && (
                    <div>
                        <label className="block text-sm font-medium mb-2">
                            {labelAssignToSpecificUsers} ({labelOptional})
                        </label>
                        {isFetchingUsers || roleUsersResponse === undefined ? (
                            <div className="flex items-center gap-2 rounded-md border border-border/50 bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
                                <Loader className="h-4 w-4 shrink-0 animate-spin" />
                                <span>{t("ticket.fetching_role_users")}</span>
                            </div>
                        ) : roleUsers.length > 0 ? (
                            <>
                                <MultiSelect
                                    options={roleUsers.map((u) => ({ _id: u._id, title: u.name }))}
                                    value={assignToUserIds}
                                    onChange={setAssignToUserIds}
                                    placeholder={placeholderSelectUsers}
                                />
                                <p className="text-[10px] text-muted-foreground mt-1">{labelMultiUserHint}</p>
                            </>
                        ) : (
                            <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs mt-1">
                                {t("ticket.no_users_for_role_warning")}
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {isEscalated ? t("ticket.assign_ticket") : t("ticket.approve_ticket")}
                    </DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <div className="flex flex-col">
                        <div className="px-6 pt-5 pb-4 space-y-4">
                            {isInitialLoading ? (
                                <ModalLoader />
                            ) : (
                                <>
                            {(isGuardTicket || isSiteTicket) && (
                                <>
                                    <p className="text-sm text-muted-foreground">
                                        {isGuardTicket
                                            ? t("ticket.guard_assign_hint")
                                            : t("ticket.site_assign_supervisor_hint")}
                                    </p>

                                    <div>
                                        <label className="block text-sm font-medium mb-2">
                                            {t("ticket.assign_type")}
                                        </label>
                                        <Select value={assignType} onValueChange={handleAssignTypeChange}>
                                            <SelectTrigger>
                                                <SelectValue placeholder={t("ticket.select_assign_type")} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value={String(ASSIGN_TYPE_ROLE)}>
                                                        {t("roles.supervisor") || "Company Role"}
                                                    </SelectItem>
                                                    {isGuardTicket && (
                                                        <SelectItem value={String(ASSIGN_TYPE_SITE_SUPERVISOR)}>
                                                            {t("site.site_supervisor") || "Site Supervisor"}
                                                        </SelectItem>
                                                    )}
                                                    {(isGuardTicket || isSiteSupervisorTicket) && (
                                                        <SelectItem value={String(ASSIGN_TYPE_SITE_MANAGER)}>
                                                            {t("site.site_management") || "Site Manager"}
                                                        </SelectItem>
                                                    )}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    {Number(assignType) === ASSIGN_TYPE_ROLE && renderRoleSelect()}
                                    {isSiteAssignment && (
                                        <div>
                                            <label className="block text-sm font-medium mb-2">
                                                {isAssigningSiteManager
                                                    ? t("site.site_management") || "Site Manager"
                                                    : t("site.site_supervisor") || "Site Supervisor"}
                                                {((isAssigningSiteManager &&
                                                    isSiteSupervisorTicket &&
                                                    siteOptions.length > 1) ||
                                                    (isAssigningSiteSupervisor &&
                                                        supervisorOptions.length > 1)) && (
                                                    <span className="text-red-500"> *</span>
                                                )}
                                            </label>
                                            {isLoadingDefaultSite ? (
                                                <Loader className="h-5 w-5 animate-spin text-muted-foreground" />
                                            ) : isAssigningSiteSupervisor ? (
                                                supervisorOptions.length > 1 ? (
                                                    <>
                                                        <Select
                                                            value={selectedSupervisorId}
                                                            onValueChange={setSelectedSupervisorId}
                                                        >
                                                            <SelectTrigger>
                                                                <SelectValue
                                                                    placeholder={
                                                                        t("ticket.select_site_supervisor") ||
                                                                        "Select Site Supervisor"
                                                                    }
                                                                />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectGroup>
                                                                    {supervisorOptions.map((supervisor) => (
                                                                        <SelectItem
                                                                            key={supervisor._id}
                                                                            value={supervisor._id}
                                                                        >
                                                                            {supervisor.name}
                                                                        </SelectItem>
                                                                    ))}
                                                                </SelectGroup>
                                                            </SelectContent>
                                                        </Select>
                                                        <p className="text-xs text-muted-foreground mt-1">
                                                            {t("ticket.guard_site_supervisor_hint")}
                                                        </p>
                                                    </>
                                                ) : supervisorOptions.length === 1 ? (
                                                    <div className="rounded-md border px-3 py-2 text-sm bg-muted/30">
                                                        {supervisorOptions[0].name}
                                                    </div>
                                                ) : (
                                                    <p className="text-sm text-muted-foreground">
                                                        {t("ticket.no_site_supervisor_for_site") ||
                                                            "No Site Supervisor found for this employee's site."}
                                                    </p>
                                                )
                                            ) : isSiteSupervisorTicket && siteOptions.length > 1 ? (
                                                <>
                                                    <Select value={selectedSiteId} onValueChange={setSelectedSiteId}>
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
                                                                        {site.name}
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectGroup>
                                                        </SelectContent>
                                                    </Select>
                                                    <p className="text-xs text-muted-foreground mt-1">
                                                        {t("ticket.site_supervisor_auto_site_hint")}
                                                    </p>
                                                </>
                                            ) : defaultSite?.name ? (
                                                <div className="rounded-md border px-3 py-2 text-sm bg-muted/30">
                                                    {defaultSite.name}
                                                </div>
                                            ) : (
                                                <p className="text-sm text-muted-foreground">
                                                    {isSiteSupervisorTicket
                                                        ? t("ticket.site_supervisor_auto_site_hint")
                                                        : t("ticket.guard_auto_site_hint") ||
                                                          "Assignee will be resolved from the creator site automatically."}
                                                </p>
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
                                    isLoading ||
                                    isAssigning ||
                                    isInitialLoading ||
                                    hasNoUsersForRole ||
                                    isSelectedRoleInvalid ||
                                    (needsRole && roles.length === 0)
                                }
                            >
                                {isLoading || isAssigning ? (
                                    <Loader className="w-4 h-4 animate-spin" />
                                ) : isEscalated ? (
                                    t("ticket.assign_ticket")
                                ) : (
                                    t("ticket.approve_ticket")
                                )}
                            </Button>
                        </DialogFooter>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default ApproveTicketModal;
