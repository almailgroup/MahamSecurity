"use client";

import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";
import { type FC, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
    approveComplain,
    fetchComplainGuardDefaultSite,
    fetchComplainRoleUsers,
    fetchComplainRoles,
    reassignComplain,
} from "@/actions/complainAction";
import type { ApproveComplainPayload, ComplainPayload, ComplainRoleOption, ComplainRoleUserOption, ReassignComplainPayload } from "@/actions/complainTypes";
import { ComplainType } from "@/actions/complainTypes";
import { UserType } from "@/actions/clientCommon";
import { handleApiError } from "@/lib/validation";

interface Props {
    open: boolean;
    close: () => void;
    complain: ComplainPayload | null;
    t: (key: string) => string;
    listQueryKey?: string;
    mode?: "approve" | "reassign";
}

const ASSIGN_TYPE_ROLE = UserType.SUPERVISOR;
const ASSIGN_TYPE_SITE = UserType.SITES;

const ApproveComplainModal: FC<Props> = ({
    open,
    close,
    complain,
    t,
    listQueryKey = "complain-list",
    mode = "approve",
}) => {
    const queryClient = useQueryClient();
    const [assignType, setAssignType] = useState<string>(String(ASSIGN_TYPE_ROLE));
    const [assignToRoleId, setAssignToRoleId] = useState("");
    const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
    const [defaultSite, setDefaultSite] = useState<{ _id: string; name: string } | null>(null);

    const isSiteComplain = complain?.complainType === ComplainType.SITE;
    const isGuardComplain = complain?.complainType === ComplainType.GUARD;
    const isReassign = mode === "reassign";

    const { data: rolesResponse } = useQuery(
        ["complain-roles"],
        async () => {
            const response = await fetchComplainRoles();
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return response.data ?? [];
        },
        { enabled: open, refetchOnWindowFocus: false }
    );

    const roles = useMemo(() => (rolesResponse ?? []) as ComplainRoleOption[], [rolesResponse]);
    const isSiteAssignment = isGuardComplain && Number(assignType) === ASSIGN_TYPE_SITE;

    const { data: roleUsersResponse, isFetching: isLoadingRoleUsers } = useQuery(
        ["complain-role-users", assignToRoleId],
        async () => {
            const response = await fetchComplainRoleUsers(assignToRoleId);
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return response.data ?? [];
        },
        { enabled: open && !!assignToRoleId && !isSiteAssignment, refetchOnWindowFocus: false }
    );

    const roleUsers = useMemo(
        () => (roleUsersResponse ?? []) as ComplainRoleUserOption[],
        [roleUsersResponse]
    );

    const { isFetching: isLoadingDefaultSite } = useQuery(
        ["complain-guard-default-site", complain?._id, assignType],
        async () => {
            const response = await fetchComplainGuardDefaultSite(complain!._id);
            if (response?.status === 2) {
                handleApiError(response);
                setDefaultSite(null);
                return null;
            }
            setDefaultSite(response.data ?? null);
            return response.data;
        },
        {
            enabled: open && !!complain?._id && isSiteAssignment,
            refetchOnWindowFocus: false,
        }
    );

    useEffect(() => {
        if (!open || !complain) return;
        setAssignType(String(ASSIGN_TYPE_ROLE));
        setDefaultSite(null);
        setSelectedUserIds([]);
        const defaultRoleId =
            complain.targetRoleId?.toString() ||
            complain.assignToRoleId?.toString() ||
            complain.targetRoleData?.roleName
                ? roles.find((role) => role.roleName === complain.targetRoleData?.roleName)?._id ?? ""
                : "";
        setAssignToRoleId(defaultRoleId);
    }, [open, complain?._id, complain?.targetRoleId, roles]);

    const toggleUserSelection = (userId: string) => {
        setSelectedUserIds((prev) =>
            prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
        );
    };

    const { mutateAsync: submitApproval, isLoading: isApproving } = useMutation(
        async (payload: ApproveComplainPayload) => approveComplain(payload),
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    handleApiError(data?.error);
                    return;
                }
                toast.success(data?.message || t("complain.approve_success"));
                queryClient.invalidateQueries([listQueryKey]);
                handleClose();
            },
        }
    );

    const { mutateAsync: submitReassign, isLoading: isReassigning } = useMutation(
        async (payload: ReassignComplainPayload) => reassignComplain(payload),
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    handleApiError(data?.error);
                    return;
                }
                toast.success(data?.message || t("complain.reassign_success"));
                queryClient.invalidateQueries([listQueryKey]);
                handleClose();
            },
        }
    );

    const handleClose = () => {
        setAssignType(String(ASSIGN_TYPE_ROLE));
        setAssignToRoleId("");
        setSelectedUserIds([]);
        setDefaultSite(null);
        close();
    };

    const buildPayload = () => {
        if (!complain) return null;

        if (isReassign) {
            const payload: ReassignComplainPayload = {
                complainId: complain._id,
                assignType: Number(assignType),
            };
            if (isSiteComplain || Number(assignType) === ASSIGN_TYPE_ROLE) {
                if (!assignToRoleId) return null;
                payload.assignType = ASSIGN_TYPE_ROLE;
                payload.assignToRoleId = assignToRoleId;
                if (selectedUserIds.length) payload.assignToUserIds = selectedUserIds;
            } else if (defaultSite?._id) {
                payload.assignToSiteId = defaultSite._id;
            }
            return payload;
        }

        const payload: ApproveComplainPayload = { complainId: complain._id };
        if (isSiteComplain) {
            if (!assignToRoleId) return null;
            payload.assignType = ASSIGN_TYPE_ROLE;
            payload.assignToRoleId = assignToRoleId;
            if (selectedUserIds.length) payload.assignToUserIds = selectedUserIds;
        } else if (Number(assignType) === ASSIGN_TYPE_SITE) {
            if (!defaultSite?._id) return null;
            payload.assignType = ASSIGN_TYPE_SITE;
            payload.assignToSiteId = defaultSite._id;
        } else {
            if (!assignToRoleId) return null;
            payload.assignType = ASSIGN_TYPE_ROLE;
            payload.assignToRoleId = assignToRoleId;
            if (selectedUserIds.length) payload.assignToUserIds = selectedUserIds;
        }
        return payload;
    };

    const handleSubmit = async () => {
        const payload = buildPayload();
        if (!payload) {
            toast.error(t("complain.assign_role_required"));
            return;
        }
        if (isReassign) {
            await submitReassign(payload as ReassignComplainPayload);
        } else {
            await submitApproval(payload as ApproveComplainPayload);
        }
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

    const isLoading = isApproving || isReassigning;

    return (
        <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {isReassign ? t("complain.reassign_complaint") : t("complain.approve_complaint")}
                    </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 px-1">
                    {isSiteComplain && (
                        <>
                            <p className="text-sm text-muted-foreground">{t("ticket.site_assign_supervisor_hint")}</p>
                            {renderRoleSelect()}
                            {renderRoleUsers()}
                        </>
                    )}

                    {isGuardComplain && (
                        <>
                            <p className="text-sm text-muted-foreground">{t("ticket.guard_assign_hint")}</p>
                            <div>
                                <label className="block text-sm font-medium mb-2">{t("ticket.assign_type")}</label>
                                <Select value={assignType} onValueChange={setAssignType}>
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
                                </div>
                            )}
                        </>
                    )}
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={handleClose}>
                        {t("common.cancel")}
                    </Button>
                    <Button onClick={handleSubmit} disabled={isLoading}>
                        {isLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("common.submit")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default ApproveComplainModal;
