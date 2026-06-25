"use client";

import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";
import { type FC, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MultiSelect } from "@/components/ui/multi-select";
import { Textarea } from "@/components/ui/textarea";
import {
    approveComplain,
    fetchComplainGuardDefaultSite,
    fetchComplainRoleUsers,
    fetchComplainRoles,
    reassignComplain,
} from "@/actions/complainAction";
import type {
    ApproveComplainPayload,
    ComplainPayload,
    ComplainRoleOption,
    ComplainRoleUserOption,
    ReassignComplainPayload,
} from "@/actions/complainTypes";
import { ComplainType } from "@/actions/complainTypes";
import { UserType } from "@/actions/clientCommon";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";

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

const isComplainRolePermissionError = (error: unknown) =>
    /complaint permission|complain permission/i.test(extractApiErrorMessage(error));

const isCeoReassignError = (error: unknown) =>
    /ceo role again|cannot assign the complaint to the ceo/i.test(extractApiErrorMessage(error));

const resolveDefaultRoleId = (
    complain: ComplainPayload | null | undefined,
    roles: ComplainRoleOption[]
): string => {
    if (!complain) return "";
    if (complain.assignToRoleId) return String(complain.assignToRoleId);
    if (complain.assignRoleId) return String(complain.assignRoleId);
    if (complain.assignRoleData?.roleName) {
        const matchedRole = roles.find((role) => role.roleName === complain.assignRoleData?.roleName);
        if (matchedRole) return matchedRole._id;
    }
    return "";
};

const ApproveComplainModal: FC<Props> = ({
    open,
    close,
    complain,
    t,
    listQueryKey = "complain-list",
    mode = "approve",
}) => {
    const queryClient = useQueryClient();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const [assignType, setAssignType] = useState<string>(String(ASSIGN_TYPE_ROLE));
    const [assignToRoleId, setAssignToRoleId] = useState("");
    const [assignToUserIds, setAssignToUserIds] = useState<string[]>([]);
    const [assignmentNotes, setAssignmentNotes] = useState("");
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
    const rolesLoaded = rolesResponse !== undefined;
    const isSiteAssignment = isGuardComplain && Number(assignType) === ASSIGN_TYPE_SITE;
    const needsRole = isSiteComplain || (isGuardComplain && Number(assignType) === ASSIGN_TYPE_ROLE);
    const needsRoleUsers = open && !!assignToRoleId && !isSiteAssignment;

    const selectedRoleId = assignToRoleId || resolveDefaultRoleId(complain, roles);
    const selectedRole = roles.find((role) => role._id === selectedRoleId);
    const isSelectedRoleInvalid = !!(
        needsRole &&
        rolesLoaded &&
        selectedRoleId &&
        selectedRole &&
        selectedRole.hasComplainPermission === false
    );
    const isCeoSelfReassign = !!(
        isReassign &&
        adminData?.userType === UserType.SUPERVISOR &&
        needsRole &&
        selectedRoleId &&
        adminData?.roleId &&
        String(selectedRoleId) === String(adminData.roleId)
    );

    const { data: roleUsersResponse, isFetching: isFetchingUsers } = useQuery(
        ["complain-role-users", assignToRoleId],
        async () => {
            const response = await fetchComplainRoleUsers(assignToRoleId);
            if (response?.status === 2) {
                return [];
            }
            return response.data ?? [];
        },
        {
            enabled: needsRoleUsers && rolesLoaded && !isSelectedRoleInvalid && !isCeoSelfReassign,
            refetchOnWindowFocus: false,
        }
    );

    const roleUsers = useMemo(
        () => (roleUsersResponse ?? []) as ComplainRoleUserOption[],
        [roleUsersResponse]
    );

    const hasNoUsersForRole = !!(
        needsRole &&
        selectedRoleId &&
        roleUsers.length === 0 &&
        !isFetchingUsers &&
        !isSelectedRoleInvalid &&
        !isCeoSelfReassign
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
        setAssignmentNotes("");
        setAssignToUserIds(complain.assignToUserIds ?? []);
        setAssignToRoleId(resolveDefaultRoleId(complain, roles));
    }, [
        open,
        complain?._id,
        complain?.assignRoleId,
        complain?.assignToRoleId,
        complain?.assignToUserIds,
        complain?.assignRoleData?.roleName,
        roles,
    ]);

    const handleAssignTypeChange = (value: string) => {
        setAssignType(value);
        setAssignToUserIds([]);
        if (value === String(ASSIGN_TYPE_ROLE)) {
            const defaultRoleId = resolveDefaultRoleId(complain, roles);
            if (defaultRoleId) setAssignToRoleId(defaultRoleId);
            setDefaultSite(null);
        }
        if (value === String(ASSIGN_TYPE_SITE)) {
            setDefaultSite(null);
        }
    };

    const handleRoleChange = (roleId: string) => {
        setAssignToRoleId(roleId);
        setAssignToUserIds([]);
    };

    const getSelectedRoleId = () => {
        if (assignToRoleId) return assignToRoleId;
        return resolveDefaultRoleId(complain, roles);
    };

    const appendAssignToUserIds = (
        payload: ApproveComplainPayload | ReassignComplainPayload
    ) => {
        if (assignToUserIds.length) {
            payload.assignToUserIds = assignToUserIds;
        }
    };

    const { mutateAsync: submitApproval, isLoading: isApproving } = useMutation(
        async (payload: ApproveComplainPayload) => approveComplain(payload),
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    if (!isComplainRolePermissionError(data?.error)) {
                        handleApiError(data?.error);
                    }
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
                    if (!isComplainRolePermissionError(data?.error) && !isCeoReassignError(data?.error)) {
                        handleApiError(data?.error);
                    }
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
        setAssignToUserIds([]);
        setAssignmentNotes("");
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
            if (assignmentNotes.trim()) {
                payload.assignmentNotes = assignmentNotes.trim();
            }
            if (isSiteComplain || Number(assignType) === ASSIGN_TYPE_ROLE) {
                const roleId = getSelectedRoleId();
                if (!roleId) return null;
                payload.assignType = ASSIGN_TYPE_ROLE;
                payload.assignTo = roleId;
                appendAssignToUserIds(payload);
            } else if (defaultSite?._id) {
                payload.assignTo = defaultSite._id;
            }
            return payload;
        }

        const payload: ApproveComplainPayload = { complainId: complain._id };
        if (assignmentNotes.trim()) {
            payload.assignmentNotes = assignmentNotes.trim();
        }
        if (isSiteComplain) {
            const roleId = getSelectedRoleId();
            if (!roleId) return null;
            payload.assignType = ASSIGN_TYPE_ROLE;
            payload.assignTo = roleId;
            appendAssignToUserIds(payload);
        } else if (Number(assignType) === ASSIGN_TYPE_SITE) {
            if (!defaultSite?._id) return null;
            payload.assignType = ASSIGN_TYPE_SITE;
            payload.assignTo = defaultSite._id;
        } else {
            const roleId = getSelectedRoleId();
            if (!roleId) return null;
            payload.assignType = ASSIGN_TYPE_ROLE;
            payload.assignTo = roleId;
            appendAssignToUserIds(payload);
        }
        return payload;
    };

    const handleSubmit = async () => {
        if (isSelectedRoleInvalid || isCeoSelfReassign) {
            return;
        }

        if (hasNoUsersForRole) {
            return;
        }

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

    const renderRoleSelect = () => {
        const labelAssignToSpecificUsers =
            t("ticket.assign_to_specific_users") !== "ticket.assign_to_specific_users"
                ? t("ticket.assign_to_specific_users")
                : "Assign to Specific Users";
        const labelOptional =
            t("common.optional") !== "common.optional" ? t("common.optional") : "Optional";
        const labelLoading =
            t("common.loading") !== "common.loading" ? t("common.loading") : "Loading...";
        const placeholderSelectUsers =
            t("ticket.select_specific_users_placeholder") !== "ticket.select_specific_users_placeholder"
                ? t("ticket.select_specific_users_placeholder")
                : "Select specific users...";
        const labelMultiUserHint =
            t("ticket.multi_user_assignment_hint") !== "ticket.multi_user_assignment_hint"
                ? t("ticket.multi_user_assignment_hint")
                : "Leave empty to assign to all users of this role.";

        return (
            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium mb-2">
                        {t("ticket.assign_to_supervisor")} <span className="text-red-500">*</span>
                    </label>
                    {roles.length > 0 ? (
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
                                                {role.hasComplainPermission === false &&
                                                    ` (${
                                                        t("complain.no_complain_permission") !==
                                                        "complain.no_complain_permission"
                                                            ? t("complain.no_complain_permission")
                                                            : "No complain permission"
                                                    })`}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                            {isSelectedRoleInvalid && (
                                <p className="text-red-500 text-xs mt-1">
                                    {t("complain.role_no_complain_permission_warning") !==
                                    "complain.role_no_complain_permission_warning"
                                        ? t("complain.role_no_complain_permission_warning")
                                        : "This role does not have complaint permissions."}
                                </p>
                            )}
                            {isCeoSelfReassign && (
                                <p className="text-red-500 text-xs mt-1">
                                    {t("complain.cannot_assign_to_ceo_again") !==
                                    "complain.cannot_assign_to_ceo_again"
                                        ? t("complain.cannot_assign_to_ceo_again")
                                        : "Cannot assign the complaint to the CEO role again."}
                                </p>
                            )}
                        </>
                    ) : (
                        <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs">
                            {t("complain.no_roles_found") !== "complain.no_roles_found"
                                ? t("complain.no_roles_found")
                                : "No roles found. Please create a role in Role Settings first."}
                        </div>
                    )}
                </div>
                {assignToRoleId && !isSelectedRoleInvalid && !isCeoSelfReassign && (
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
                                <p className="text-[10px] text-muted-foreground mt-1">{labelMultiUserHint}</p>
                            </>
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

    const isLoading = isApproving || isReassigning;

    return (
        <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {isReassign
                            ? t("complain.assign_complaint") !== "complain.assign_complaint"
                                ? t("complain.assign_complaint")
                                : t("complain.reassign_complaint")
                            : t("complain.approve_complaint")}
                    </DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <div className="flex flex-col">
                        <div className="px-6 pt-5 pb-4 space-y-4">
                            {isSiteComplain && (
                                <>
                                    <p className="text-sm text-muted-foreground">
                                        {t("ticket.site_assign_supervisor_hint")}
                                    </p>
                                    {renderRoleSelect()}
                                </>
                            )}

                            {isGuardComplain && (
                                <>
                                    <p className="text-sm text-muted-foreground">{t("ticket.guard_assign_hint")}</p>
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
                                            <label className="block text-sm font-medium mb-2">
                                                {t("ticket.assign_to_site")}
                                            </label>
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
                                                <p className="text-sm text-red-500">
                                                    {t("ticket.no_active_site_for_guard")}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </>
                            )}
                            <div>
                                <label className="block text-sm font-medium mb-2">
                                    {t("complain.assignment_notes") !== "complain.assignment_notes" ? t("complain.assignment_notes") : "Assignment Notes"} ({(t("common.optional") !== "common.optional" ? t("common.optional") : "Optional")})
                                </label>
                                <Textarea
                                    value={assignmentNotes}
                                    onChange={(e) => setAssignmentNotes(e.target.value)}
                                    placeholder={t("complain.assignment_notes_placeholder") !== "complain.assignment_notes_placeholder" ? t("complain.assignment_notes_placeholder") : "Enter assignment notes..."}
                                    rows={3}
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={handleClose}>
                                {t("common.cancel")}
                            </Button>
                            <Button
                                type="button"
                                onClick={handleSubmit}
                                disabled={isLoading || hasNoUsersForRole || isSelectedRoleInvalid || isCeoSelfReassign}
                            >
                                {isLoading ? (
                                    <Loader className="w-4 h-4 animate-spin" />
                                ) : (
                                    t("common.submit")
                                )}
                            </Button>
                        </DialogFooter>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default ApproveComplainModal;
