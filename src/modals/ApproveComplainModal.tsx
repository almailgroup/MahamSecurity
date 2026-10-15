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
import { ModalLoader } from "@/components/common/loader2";
import {
    approveComplain,
    fetchComplainGuardDefaultSite,
    fetchComplainRoleUsers,
    fetchComplainRoles,
    reassignComplain,
} from "@/actions/complainAction";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import type {
    ApproveComplainPayload,
    ComplainPayload,
    ComplainRoleOption,
    ComplainRoleUserOption,
    ReassignComplainPayload,
} from "@/actions/complainTypes";
import { ComplainAssignType, ComplainType, isSiteSideComplainType } from "@/actions/complainTypes";
import { UserType } from "@/actions/clientCommon";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";

interface Props {
    open: boolean;
    close: () => void;
    complain: ComplainPayload | null;
    t: TranslationFunction;
    listQueryKey?: string;
    mode?: "approve" | "reassign";
}

const ASSIGN_TYPE_ROLE = ComplainAssignType.ROLE;
const ASSIGN_TYPE_SITE_SUPERVISOR = ComplainAssignType.SITE_SUPERVISOR;
const ASSIGN_TYPE_SITE_MANAGER = ComplainAssignType.SITE_MANAGER;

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
    const requestedRoleId = complain.assignToRoleId ? String(complain.assignToRoleId) : "";
    if (requestedRoleId && roles.some((role) => role._id === requestedRoleId)) {
        return requestedRoleId;
    }
    if (complain.assignToRoleData?.roleName) {
        const matchedRole = roles.find((role) => role.roleName === complain.assignToRoleData?.roleName);
        if (matchedRole) return matchedRole._id;
    }
    return "";
};

const getRequestedRoleLabel = (complain: ComplainPayload | null | undefined): string => {
    if (!complain) return "";
    return complain.assignToRoleData?.roleName?.trim() || "";
};

const isRequestedRoleMissingPermission = (
    complain: ComplainPayload | null | undefined,
    roles: ComplainRoleOption[],
    rolesLoaded: boolean
): boolean => {
    if (!rolesLoaded || !complain) return false;
    const requestedRoleId = complain.assignToRoleId ? String(complain.assignToRoleId) : "";
    if (!requestedRoleId && !complain.assignToRoleData?.roleName) return false;
    if (requestedRoleId && roles.some((role) => role._id === requestedRoleId)) return false;
    if (
        !requestedRoleId &&
        complain.assignToRoleData?.roleName &&
        roles.some((role) => role.roleName === complain.assignToRoleData?.roleName)
    ) {
        return false;
    }
    return true;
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
    const [siteOptions, setSiteOptions] = useState<{ _id: string; name: string }[]>([]);
    const [supervisorOptions, setSupervisorOptions] = useState<{ _id: string; name: string }[]>([]);
    const [selectedSiteId, setSelectedSiteId] = useState("");
    const [selectedSupervisorId, setSelectedSupervisorId] = useState("");

    const isSiteSupervisorComplain = complain?.complainType === ComplainType.SITE_SUPERVISOR;
    const isSiteComplain = isSiteSideComplainType(complain?.complainType);
    const isGuardComplain = complain?.complainType === ComplainType.GUARD;
    const isReassign = mode === "reassign";
    const isAssigningSiteManager = Number(assignType) === ASSIGN_TYPE_SITE_MANAGER;
    const isAssigningSiteSupervisor = Number(assignType) === ASSIGN_TYPE_SITE_SUPERVISOR;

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

    const roles = useMemo(
        () =>
            ((rolesResponse ?? []) as ComplainRoleOption[]).filter(
                (role) => role.hasComplainPermission !== false
            ),
        [rolesResponse]
    );
    const rolesLoaded = rolesResponse !== undefined;
    const isInitialLoading = open && !rolesLoaded;
    const isSiteAssignment =
        Number(assignType) === ASSIGN_TYPE_SITE_SUPERVISOR ||
        Number(assignType) === ASSIGN_TYPE_SITE_MANAGER;
    const needsRole = Number(assignType) === ASSIGN_TYPE_ROLE;
    const needsRoleUsers = open && !!assignToRoleId && !isSiteAssignment;

    const selectedRoleId = assignToRoleId || resolveDefaultRoleId(complain, roles);
    const selectedRole = roles.find((role) => role._id === selectedRoleId);
    const requestedRoleMissingPermission = isRequestedRoleMissingPermission(
        complain,
        roles,
        rolesLoaded
    );
    const requestedRoleLabel = getRequestedRoleLabel(complain);
    const isSelectedRoleInvalid = !!(
        needsRole &&
        rolesLoaded &&
        assignToRoleId &&
        !selectedRole
    );
    const showOriginalRolePermissionHint = !!(
        needsRole &&
        requestedRoleMissingPermission &&
        !assignToRoleId
    );
    const isCeoSelfReassign = !!(
        isReassign &&
        adminData?.userType === UserType.COMPANY_ROLE &&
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
        rolesLoaded &&
        selectedRoleId &&
        roleUsersResponse !== undefined &&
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
            setSelectedSiteId(sites.length === 1 ? sites[0]._id : "");
            setSelectedSupervisorId(supervisors.length === 1 ? supervisors[0]._id : "");
            return data;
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
        setSiteOptions([]);
        setSupervisorOptions([]);
        setSelectedSiteId("");
        setSelectedSupervisorId("");
        setAssignmentNotes("");
        setAssignToUserIds(complain.assignToUserIds ?? []);
        setAssignToRoleId(resolveDefaultRoleId(complain, roles));
    }, [
        open,
        complain?._id,
        complain?.assignToRoleId,
        complain?.assignToUserIds,
        complain?.assignToRoleData?.roleName,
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
            const defaultRoleId = resolveDefaultRoleId(complain, roles);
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
                queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                queryClient.invalidateQueries(["todayAttendanceSummary"]);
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
                queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                queryClient.invalidateQueries(["todayAttendanceSummary"]);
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
        setSiteOptions([]);
        setSupervisorOptions([]);
        setSelectedSiteId("");
        setSelectedSupervisorId("");
        close();
    };

    const buildPayload = () => {
        if (!complain) return null;

        const selectedAssignType = Number(assignType);
        const payload: ApproveComplainPayload & ReassignComplainPayload = {
            complainId: complain._id,
            assignType: selectedAssignType,
        };
        if (assignmentNotes.trim()) {
            payload.assignmentNotes = assignmentNotes.trim();
        }

        if (selectedAssignType === ASSIGN_TYPE_ROLE) {
            const roleId = getSelectedRoleId();
            if (!roleId) return null;
            payload.assignTo = roleId;
            appendAssignToUserIds(payload);
            return payload;
        }

        if (selectedAssignType === ASSIGN_TYPE_SITE_SUPERVISOR) {
            const supervisorId =
                selectedSupervisorId || (supervisorOptions.length === 1 ? supervisorOptions[0]._id : "");
            if (!supervisorId) return null;
            payload.assignTo = supervisorId;
            return payload;
        }

        const siteAssigneeId = selectedSiteId || defaultSite?._id;
        if (
            isSiteSupervisorComplain &&
            selectedAssignType === ASSIGN_TYPE_SITE_MANAGER &&
            !siteAssigneeId
        ) {
            return null;
        }
        if (siteAssigneeId) {
            payload.assignTo = siteAssigneeId;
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
            toast.error(
                Number(assignType) === ASSIGN_TYPE_SITE_SUPERVISOR
                    ? t("ticket.select_site_supervisor") || "Please select Site Supervisor."
                    : Number(assignType) === ASSIGN_TYPE_SITE_MANAGER
                      ? t("ticket.select_site_management") || "Please select Site Management."
                      : t("complain.assign_role_required")
            );
            return;
        }
        if (isReassign) {
            await submitReassign(payload as ReassignComplainPayload);
        } else {
            await submitApproval(payload as ApproveComplainPayload);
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
                            {showOriginalRolePermissionHint && (
                                <div className="mb-2 p-3 border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 rounded-md text-xs">
                                    {requestedRoleLabel
                                        ? t("complain.original_role_no_permission", {
                                              roleName: requestedRoleLabel,
                                          })
                                        : t("complain.role_no_complain_permission_warning")}
                                </div>
                            )}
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
                                    {t("complain.role_no_complain_permission_warning")}
                                </p>
                            )}
                            {isCeoSelfReassign && (
                                <p className="text-red-500 text-xs mt-1">
                                    {t("complain.cannot_assign_to_ceo_again")}
                                </p>
                            )}
                        </>
                    ) : (
                        <div className="p-3 border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400 rounded-md text-xs">
                            {t("complain.no_complain_roles_available")}
                        </div>
                    )}
                </div>
                {assignToRoleId && !isSelectedRoleInvalid && !isCeoSelfReassign && (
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

    const isLoading = isApproving || isReassigning;

    return (
        <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {isReassign
                            ? t("complain.reassign_complaint")
                            : t("complain.approve_complaint")}
                    </DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <div className="flex flex-col">
                        <div className="px-6 pt-5 pb-4 space-y-4">
                            {isInitialLoading ? (
                                <ModalLoader />
                            ) : (
                                <>
                            {(isGuardComplain || isSiteComplain) && (
                                <>
                                    <p className="text-sm text-muted-foreground">
                                        {isGuardComplain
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
                                                    {isGuardComplain && (
                                                        <SelectItem value={String(ASSIGN_TYPE_SITE_SUPERVISOR)}>
                                                            {t("site.site_supervisor") || "Site Supervisor"}
                                                        </SelectItem>
                                                    )}
                                                    {(isGuardComplain || isSiteSupervisorComplain) && (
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
                                                    isSiteSupervisorComplain &&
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
                                            ) : isSiteSupervisorComplain && siteOptions.length > 1 ? (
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
                                                    {isSiteSupervisorComplain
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
                                    {t("complain.assignment_notes")} ({t("common.optional")})
                                </label>
                                <Textarea
                                    value={assignmentNotes}
                                    onChange={(e) => setAssignmentNotes(e.target.value)}
                                    placeholder={t("complain.assignment_notes_placeholder")}
                                    rows={3}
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
                                    isInitialLoading ||
                                    hasNoUsersForRole ||
                                    isSelectedRoleInvalid ||
                                    isCeoSelfReassign ||
                                    (needsRole && roles.length === 0)
                                }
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
