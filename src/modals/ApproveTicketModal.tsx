"use client";

import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";
import { type FC, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
    approveSupportTicket,
    fetchGuardDefaultSite,
    fetchSupportTicketRoles,
    ticketDetails,
    type ApproveTicketPayload,
    type TicketDetailsPayload,
} from "@/actions/supportTicketAction";
import { UserType } from "@/actions/clientCommon";
import { handleApiError } from "@/lib/validation";

interface Props {
    open: boolean;
    close: () => void;
    ticket: TicketDetailsPayload | null;
    t: (key: string) => string;
    listQueryKey: string;
}

const ASSIGN_TYPE_ROLE = 1;
const ASSIGN_TYPE_SITE = 2;

type RoleOption = { _id: string; roleName: string };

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
        if (!open || !activeTicket) return;

        setAssignType(String(ASSIGN_TYPE_ROLE));
        setDefaultSite(null);
        setAssignmentNotes("");

        const defaultRoleId = resolveDefaultRoleId(activeTicket, roles);
        setAssignToRoleId(defaultRoleId);
    }, [open, activeTicket?.ticketId, activeTicket?.assignToRoleId, activeTicket?.assignToRoleData?.roleName, roles]);

    const handleAssignTypeChange = (value: string) => {
        setAssignType(value);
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
        setDefaultSite(null);
        setAssignmentNotes("");
        close();
    };

    const handleSubmit = async () => {
        if (!activeTicket) return;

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
            payload.assignToRoleId = roleId;
        } else if (isGuardTicket) {
            payload.assignType = Number(assignType);
            if (Number(assignType) === ASSIGN_TYPE_ROLE) {
                const roleId = getSelectedRoleId();
                if (!roleId) {
                    toast.error(t("ticket.assign_role_required"));
                    return;
                }
                payload.assignToRoleId = roleId;
            }
            if (Number(assignType) === ASSIGN_TYPE_SITE) {
                if (!defaultSite?._id) {
                    toast.error(t("ticket.no_active_site_for_guard"));
                    return;
                }
                payload.assignToSiteId = defaultSite._id;
            }
        }

        await approveTicket(payload);
    };

    const renderRoleSelect = () => (
        <div>
            <label className="block text-sm font-medium mb-2">{t("ticket.assign_to_supervisor")}</label>
            <Select value={assignToRoleId} onValueChange={setAssignToRoleId}>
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
        </div>
    );

    return (
        <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t("ticket.approve_ticket")}</DialogTitle>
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
                                    <div>
                                        <label className="block text-sm font-medium mb-2">{t("ticket.assign_type")}</label>
                                        <Select value={String(ASSIGN_TYPE_ROLE)} disabled>
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value={String(ASSIGN_TYPE_ROLE)}>
                                                    {t("ticket.assign_to_supervisor_role")}
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    {renderRoleSelect()}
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
                                    {Number(assignType) === ASSIGN_TYPE_ROLE && renderRoleSelect()}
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
                            <Button type="button" onClick={handleSubmit} disabled={isLoading || isLoadingTicket}>
                                {isLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("ticket.approve_ticket")}
                            </Button>
                        </DialogFooter>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default ApproveTicketModal;
