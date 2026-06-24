"use client";

import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";
import { type FC, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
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

const ASSIGN_TYPE_ROLE = UserType.SUPERVISOR;
const ASSIGN_TYPE_SITE = UserType.SITES;

type RoleOption = { _id: string; roleName: string; hasSupportPermission?: boolean };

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
    const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
    const [assignToUserIds, setAssignToUserIds] = useState<string[]>([]);
    const [roleUsers, setRoleUsers] = useState<{ _id: string; name: string }[]>([]);
    const [isFetchingUsers, setIsFetchingUsers] = useState(false);
    const [defaultSite, setDefaultSite] = useState<{ _id: string; name: string } | null>(null);
    const [assignmentNotes, setAssignmentNotes] = useState("");
    const isSiteTicket = ticket?.userType === UserType.SITES;
    const isGuardTicket = ticket?.userType === UserType.GUARD;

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

    const roles = useMemo(() => (rolesResponse ?? []) as RoleOption[], [rolesResponse]);

    const isSiteAssignment = isGuardTicket && Number(assignType) === ASSIGN_TYPE_SITE;

    const { data: roleUsersResponse, isFetching: isLoadingRoleUsers } = useQuery(
        ["support-ticket-role-users", assignToRoleId],
        async () => {
            const response = await fetchSupportTicketRoleUsers(assignToRoleId);
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return response.data ?? [];
        },
        { enabled: open && !!assignToRoleId && !isSiteAssignment, refetchOnWindowFocus: false }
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
                return null;
            }
            setDefaultSite(response.data ?? null);
            return response.data;
        },
        {
            enabled: open && !!activeTicket?.ticketId && isSiteAssignment,
            refetchOnWindowFocus: false,
        }
    );

    useEffect(() => {
        if (!assignToRoleId) {
            setRoleUsers([]);
            setAssignToUserIds([]);
            return;
        }

        let active = true;
        setIsFetchingUsers(true);
        fetchSupportTicketRoleUsers(assignToRoleId).then((res) => {
            if (!active) return;
            setIsFetchingUsers(false);
            if (res && res.status === 2) {
                handleApiError(res);
                setRoleUsers([]);
            } else if (res) {
                setRoleUsers(res.data ?? []);
            } else {
                setRoleUsers([]);
            }
        }).catch(() => {
            if (active) setIsFetchingUsers(false);
        });

        return () => {
            active = false;
        };
    }, [assignToRoleId]);

    useEffect(() => {
        if (!open || !activeTicket) return;

        setAssignType(String(ASSIGN_TYPE_ROLE));
        setDefaultSite(null);
        setAssignmentNotes("");
        setSelectedUserIds([]);
        setAssignToUserIds(activeTicket.assignToUserIds ?? []);

        const defaultRoleId = resolveDefaultRoleId(activeTicket, roles);
        setAssignToRoleId(defaultRoleId);
    }, [open, activeTicket?.ticketId, activeTicket?.assignToRoleId, activeTicket?.assignToRoleData?.roleName, activeTicket?.assignToUserIds, roles]);

    const handleAssignTypeChange = (value: string) => {
        setAssignType(value);
        setSelectedUserIds([]);
        if (value === String(ASSIGN_TYPE_ROLE)) {
            const defaultRoleId = resolveDefaultRoleId(activeTicket, roles);
            if (defaultRoleId) setAssignToRoleId(defaultRoleId);
            setDefaultSite(null);
        }
        if (value === String(ASSIGN_TYPE_SITE)) {
            setDefaultSite(null);
        }
    };

    const getSelectedRoleId = () => {
        if (assignToRoleId) return assignToRoleId;
        return resolveDefaultRoleId(activeTicket, roles);
    };

    const toggleUserSelection = (userId: string) => {
        setSelectedUserIds((prev) =>
            prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
        );
    };

    const appendAssignToUserIds = (payload: ApproveTicketPayload | AssignTicketPayload) => {
        if (selectedUserIds.length) {
            payload.assignToUserIds = selectedUserIds;
        }
    };

    const { mutateAsync: approveTicket, isLoading } = useMutation(
        async (payload: ApproveTicketPayload) => approveSupportTicket(payload),
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    handleApiError(data?.error);
                    return;
                }
                toast.success(data?.message || t("ticket.approve_success"));
                queryClient.invalidateQueries([listQueryKey]);
                queryClient.invalidateQueries(["ticketDetails", ticket?.ticketId || ticket?._id]);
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
                    handleApiError(data?.error);
                    return;
                }
                toast.success(data?.message || t("ticket.approve_success"));
                queryClient.invalidateQueries([listQueryKey]);
                queryClient.invalidateQueries(["ticketDetails", ticket?.ticketId || ticket?._id]);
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
        setSelectedUserIds([]);
        setAssignToUserIds([]);
        setRoleUsers([]);
        setDefaultSite(null);
        setAssignmentNotes("");
        close();
    };

    const needsRole = isSiteTicket || (isGuardTicket && Number(assignType) === ASSIGN_TYPE_ROLE);

    const selectedRoleId = getSelectedRoleId();
    const selectedRole = roles.find((role) => role._id === selectedRoleId);
    const isSelectedRoleInvalid = !!(needsRole && selectedRole && selectedRole.hasSupportPermission === false);

    const hasNoUsersForRole = !!(needsRole && getSelectedRoleId() && roleUsers.length === 0 && !isFetchingUsers && !isSelectedRoleInvalid);

    const handleSubmit = async () => {
        if (!activeTicket) return;

        // Block assignment if the selected role has no users
        if (hasNoUsersForRole) {
            toast.error(
                t("ticket.no_users_for_role_warning") !== "ticket.no_users_for_role_warning"
                    ? t("ticket.no_users_for_role_warning")
                    : "No users found for this role. Please choose another role or add a user for this role."
            );
            return;
        }

        const isEscalatedTicket = isEscalated;

        if (isEscalatedTicket) {
            // CEO re-assigning an escalated ticket — call assign API
            const payload: AssignTicketPayload = {
                ticketId: activeTicket.ticketId,
                assignType: Number(assignType),
                assignmentNotes: assignmentNotes.trim() || undefined,
            };

            if (isSiteTicket) {
                const roleId = getSelectedRoleId();
                if (!roleId) {
                    toast.error(t("ticket.assign_supervisor_required"));
                    return;
                }
                payload.assignType = ASSIGN_TYPE_ROLE;
                payload.assignTo = roleId;
                appendAssignToUserIds(payload);
                payload.assignToUserIds = assignToUserIds;
            } else if (isGuardTicket) {
                if (Number(assignType) === ASSIGN_TYPE_ROLE) {
                    const roleId = getSelectedRoleId();
                    if (!roleId) {
                        toast.error(t("ticket.assign_role_required"));
                        return;
                    }
                    payload.assignTo = roleId;
                    appendAssignToUserIds(payload);
                    payload.assignToUserIds = assignToUserIds;
                }
                if (Number(assignType) === ASSIGN_TYPE_SITE) {
                    if (!defaultSite?._id) {
                        toast.error(t("ticket.no_active_site_for_guard"));
                        return;
                    }
                    payload.assignTo = defaultSite._id;
                }
            }

            await assignTicket(payload);
        } else {
            // Company approving a pending ticket — call approve API
            const payload: ApproveTicketPayload = {
                ticketId: activeTicket.ticketId,
                assignmentNotes: assignmentNotes.trim() || undefined,
            };

            if (isSiteTicket) {
                const roleId = getSelectedRoleId();
                if (!roleId) {
                    toast.error(t("ticket.assign_supervisor_required"));
                    return;
                }
                payload.assignType = ASSIGN_TYPE_ROLE;
                payload.assignTo = roleId;
                appendAssignToUserIds(payload);
                payload.assignToUserIds = assignToUserIds;
            } else if (isGuardTicket) {
                payload.assignType = Number(assignType);
                if (Number(assignType) === ASSIGN_TYPE_ROLE) {
                    const roleId = getSelectedRoleId();
                    if (!roleId) {
                        toast.error(t("ticket.assign_role_required"));
                        return;
                    }
                    payload.assignTo = roleId;
                    appendAssignToUserIds(payload);
                    payload.assignToUserIds = assignToUserIds;
                }
                if (Number(assignType) === ASSIGN_TYPE_SITE) {
                    if (!defaultSite?._id) {
                        toast.error(t("ticket.no_active_site_for_guard"));
                        return;
                    }
                    payload.assignTo = defaultSite._id;
                }
            }

            await approveTicket(payload);
        }
    };

    const renderRoleSelect = () => {
        const labelAssignToSpecificUsers = t("ticket.assign_to_specific_users") !== "ticket.assign_to_specific_users" ? t("ticket.assign_to_specific_users") : "Assign to Specific Users";
        const labelOptional = t("common.optional") !== "common.optional" ? t("common.optional") : "Optional";
        const labelLoading = t("common.loading") !== "common.loading" ? t("common.loading") : "Loading...";
        const placeholderSelectUsers = t("ticket.select_specific_users_placeholder") !== "ticket.select_specific_users_placeholder" ? t("ticket.select_specific_users_placeholder") : "Select specific users...";
        const labelNoUsers = t("ticket.no_users_for_this_role") !== "ticket.no_users_for_this_role" ? t("ticket.no_users_for_this_role") : "No users found for this role";
        const labelMultiUserHint = t("ticket.multi_user_assignment_hint") !== "ticket.multi_user_assignment_hint" ? t("ticket.multi_user_assignment_hint") : "Leave empty to assign to all users of this role.";

        return (
            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium mb-2">{t("ticket.assign_to_supervisor")} <span className="text-red-500">*</span></label>
                    {roles.length > 0 ? (
                        <>
                            <Select value={assignToRoleId} onValueChange={setAssignToRoleId}>
                                <SelectTrigger>
                                    <SelectValue placeholder={t("ticket.select_supervisor_role")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        {roles.map((role) => (
                                            <SelectItem key={role._id} value={role._id}>
                                                {role.roleName} {role.hasSupportPermission === false && `(${t("ticket.no_support_permission") !== "ticket.no_support_permission" ? t("ticket.no_support_permission") : "No support permission"})`}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                            {isSelectedRoleInvalid && (
                                <p className="text-red-500 text-xs mt-1">
                                    {t("ticket.role_no_support_permission_warning") !== "ticket.role_no_support_permission_warning"
                                        ? t("ticket.role_no_support_permission_warning")
                                        : "This role does not have support ticket permissions."}
                                </p>
                            )}
                        </>
                    ) : (
                        <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs">
                            {t("ticket.no_roles_found") !== "ticket.no_roles_found"
                                ? t("ticket.no_roles_found")
                                : "No roles found. Please create a role in Role Settings first."}
                        </div>
                    )}
                </div>
                {assignToRoleId && !isSelectedRoleInvalid && (
                    <div>
                        <label className="block text-sm font-medium mb-2">
                            {labelAssignToSpecificUsers} ({labelOptional})
                        </label>
                        {isFetchingUsers ? (
                            <>
                                <p className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Loader className="w-3 h-3 animate-spin" />
                                    {labelLoading}
                                </p>
                                <p className="text-[10px] text-muted-foreground mt-1">
                                    {labelMultiUserHint}
                                </p>
                            </>
                        ) : roleUsers.length > 0 ? (
                            <>
                                <MultiSelect
                                    options={roleUsers.map((u) => ({ _id: u._id, title: u.name }))}
                                    value={assignToUserIds}
                                    onChange={setAssignToUserIds}
                                    placeholder={placeholderSelectUsers}
                                />
                                <p className="text-[10px] text-muted-foreground mt-1">
                                    {labelMultiUserHint}
                                </p>
                            </>
                        ) : (
                            <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs mt-1">
                                {t("ticket.no_users_for_role_warning") !== "ticket.no_users_for_role_warning"
                                    ? t("ticket.no_users_for_role_warning")
                                    : "No users found for this role. Please choose another role or add a user for this role."}
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    };

    const renderRoleUsers = () => {
        if (isSiteAssignment || !assignToRoleId) return null;
        return (
            <div>
                <label className="block text-sm font-medium mb-2">{t("complain.assign_specific_users")}</label>
                {isLoadingRoleUsers ? (
                    <p className="text-sm text-muted-foreground flex items-center gap-2">
                        <Loader className="w-4 h-4 animate-spin" />
                        {t("common.loading")}
                    </p>
                ) : roleUsers.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t("complain.no_users_in_role")}</p>
                ) : (
                    <div className="max-h-40 overflow-y-auto space-y-2 rounded-md border p-3">
                        {roleUsers.map((user) => (
                            <label key={user._id} className="flex items-center gap-2 text-sm cursor-pointer">
                                <Checkbox
                                    checked={selectedUserIds.includes(user._id)}
                                    onCheckedChange={() => toggleUserSelection(user._id)}
                                />
                                <span>{user.name}</span>
                            </label>
                        ))}
                    </div>
                )}
            </div>
        );
    };

    const isEscalated = activeTicket?.reviewStatus === 2;

    return (
        <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{isEscalated ? t("ticket.assign_ticket") : t("ticket.approve_ticket")}</DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <div className="flex flex-col">
                        <div className="px-6 pt-5 pb-4 space-y-4">
                            {isLoadingTicket && (
                                <p className="text-sm text-muted-foreground flex items-center gap-2">
                                    <Loader className="w-4 h-4 animate-spin" />
                                    {t("common.loading")}
                                </p>
                            )}

                            {isSiteTicket && (
                                <>
                                    <p className="text-sm text-muted-foreground">{t("ticket.site_assign_supervisor_hint")}</p>
                                    {renderRoleSelect()}
                                    {renderRoleUsers()}
                                </>
                            )}

                            {isGuardTicket && (
                                <>
                                    <p className="text-sm text-muted-foreground">{t("ticket.guard_assign_hint")}</p>
                                    <div>
                                        <label className="block text-sm font-medium mb-2">{t("ticket.assign_type")}</label>
                                        <Select value={assignType} onValueChange={handleAssignTypeChange}>
                                            <SelectTrigger>
                                                <SelectValue placeholder={t("ticket.select_assign_type")} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value={String(ASSIGN_TYPE_ROLE)}>
                                                        {t("ticket.assign_to_supervisor_role")}
                                                    </SelectItem>
                                                    <SelectItem value={String(ASSIGN_TYPE_SITE)}>
                                                        {t("ticket.assign_to_site")}
                                                    </SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    {Number(assignType) === ASSIGN_TYPE_ROLE && (
                                        <>
                                            {renderRoleSelect()}
                                            {renderRoleUsers()}
                                        </>
                                    )}
                                    {Number(assignType) === ASSIGN_TYPE_SITE && (
                                        <div>
                                            <label className="block text-sm font-medium mb-2">{t("ticket.assign_to_site")}</label>
                                            {isLoadingDefaultSite ? (
                                                <p className="text-sm text-muted-foreground flex items-center gap-2">
                                                    <Loader className="w-4 h-4 animate-spin" />
                                                    {t("common.loading")}
                                                </p>
                                            ) : defaultSite?.name ? (
                                                <div className="rounded-md border px-3 py-2 text-sm bg-muted/30">
                                                    {defaultSite.name}
                                                </div>
                                            ) : (
                                                <p className="text-sm text-red-500">{t("ticket.no_active_site_for_guard")}</p>
                                            )}
                                            <p className="text-xs text-muted-foreground mt-2">
                                                {t("ticket.guard_auto_site_hint")}
                                            </p>
                                        </div>
                                    )}
                                </>
                            )}

                            <div>
                                <label className="block text-sm font-medium mb-2">{t("ticket.assignment_notes")}</label>
                                <Textarea
                                    value={assignmentNotes}
                                    onChange={(e) => setAssignmentNotes(e.target.value)}
                                    placeholder={t("ticket.enter_assignment_notes")}
                                    rows={3}
                                    className="resize-none"
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={handleClose}>
                                {t("common.cancel")}
                            </Button>
                            <Button type="button" onClick={handleSubmit} disabled={isLoading || isAssigning || isLoadingTicket || hasNoUsersForRole || isSelectedRoleInvalid}>
                                {(isLoading || isAssigning) ? <Loader className="w-4 h-4 animate-spin" /> : (isEscalated ? t("ticket.assign_ticket") : t("ticket.approve_ticket"))}
                            </Button>
                        </DialogFooter>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default ApproveTicketModal;
