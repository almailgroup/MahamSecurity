"use client";

import { useEffect, useRef, useState, type UIEvent } from "react";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader, Search, UserMinus, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { getGuardList } from "@/actions/authAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import { UserType } from "@/actions/clientCommon";
import {
  getGuardGroupById,
  getGroupAssignments,
  updateGroupMembers,
  GuardGroupItem,
} from "@/actions/graceConfigAction";
import { handleApiError } from "@/lib/validation";
import { graceText, GraceTranslate } from "./graceText";

interface GuardOption {
  _id: string;
  name: string;
  email?: string;
  guardNumber?: string;
  assignedGroupId?: string;
  assignedGroupName?: string;
}

const PAGE_SIZE = 20;

type AssignmentConflict = {
  guardId: string;
  guardName: string;
  groupName: string;
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  group: GuardGroupItem | null;
  t?: GraceTranslate;
}

export default function ManageGroupMembersModal({
  isOpen,
  onClose,
  onSuccess,
  group,
  t,
}: Props) {
    const text = (key: string, fallback: string, options?: Record<string, unknown>) =>
      graceText(t, key, fallback, options);
    const isSsGroup =
      Number(group?.assigneeUserType) === UserType.SITE_SUPERVISOR;
    const [selectedGuardIds, setSelectedGuardIds] = useState<string[]>([]);
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [guards, setGuards] = useState<GuardOption[]>([]);
    const [pinnedGuards, setPinnedGuards] = useState<GuardOption[]>([]);
    const [assignments, setAssignments] = useState<Map<string, { groupId: string; groupName: string }>>(new Map());
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [assignmentConflicts, setAssignmentConflicts] = useState<AssignmentConflict[]>([]);
    const [isLoadingDetails, setIsLoadingDetails] = useState(false);
    const loadingMoreRef = useRef(false);

    const { mutateAsync: saveMembers, isLoading: isSaving } = useMutation((guardIds: string[]) => {
        if (!group?._id) return Promise.resolve(null);
        return updateGroupMembers(group._id, guardIds);
    });

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (isOpen && group?._id) {
      setPage(1);
      setGuards([]);
      loadGroupDetails(group._id);
    } else {
      setSelectedGuardIds([]);
      setSearch("");
      setDebouncedSearch("");
      setGuards([]);
      setPinnedGuards([]);
      setPage(1);
      setHasMore(false);
      setAssignmentConflicts([]);
    }
  }, [isOpen, group]);

  useEffect(() => {
    if (!isOpen || !group?._id) return;
    let cancelled = false;
    const loadGuards = async () => {
      loadingMoreRef.current = true;
      const response = isSsGroup
        ? await siteSupervisorList({
            page,
            limit: PAGE_SIZE,
            search: debouncedSearch,
            isActive: "1",
            isPermission: true,
          })
        : await getGuardList({
            page,
            limit: PAGE_SIZE,
            search: debouncedSearch,
            isPermission: true,
          });
      if (cancelled) return;
      loadingMoreRef.current = false;
      if (response?.status === 2) {
        handleApiError(response);
        return;
      }
      const rows: GuardOption[] = (response?.data || []).map((person: any) => ({
        _id: String(person._id),
        name: person.name,
        email: person.email,
        guardNumber: person.guardNumber || person.supervisorNumber || "",
      }));
      setGuards((current) => {
        if (page === 1) return rows;
        const seen = new Set(current.map((item) => item._id));
        return [...current, ...rows.filter((item) => !seen.has(item._id))];
      });
      const total = Number(response?.meta?.total || 0);
      setHasMore(page * PAGE_SIZE < total);
    };
    loadGuards();
    return () => {
      cancelled = true;
    };
  }, [isOpen, group?._id, page, debouncedSearch, isSsGroup]);

    const loadGroupDetails = async (groupId: string) => {
        setIsLoadingDetails(true);
        try {
            const [detailResponse, assignmentResponse] = await Promise.all([
              getGuardGroupById(groupId),
              getGroupAssignments(),
            ]);
            if (detailResponse?.status === 2 || detailResponse?.error) {
                handleApiError(detailResponse);
                return;
            }
            if (assignmentResponse?.status === 2 || assignmentResponse?.error) {
                handleApiError(assignmentResponse);
            } else {
              const nextAssignments = new Map<string, { groupId: string; groupName: string }>();
              (assignmentResponse?.data || []).forEach((item: any) => {
                nextAssignments.set(String(item.guardId), {
                  groupId: String(item.groupId),
                  groupName: item.groupName || "",
                });
              });
              setAssignments(nextAssignments);
            }
            if (detailResponse.data?.members) {
                const members = detailResponse.data.members as any[];
                const ids = members.map((member) => (typeof member === "string" ? member : member._id));
                setSelectedGuardIds(ids.map(String));
                setPinnedGuards(
                  members
                    .filter((member) => typeof member !== "string")
                    .map((member) => ({
                      _id: String(member._id),
                      name: member.name,
                      email: member.email,
                      guardNumber: member.guardNumber || "",
                    }))
                );
            }
        } finally {
            setIsLoadingDetails(false);
        }
    };

    const closeModal = () => {
        setSelectedGuardIds([]);
        setSearch("");
        setDebouncedSearch("");
        setAssignmentConflicts([]);
        setPage(1);
        onClose();
    };

    const handleSave = async () => {
        if (!group?._id) return;
        setAssignmentConflicts([]);
        const res = await saveMembers(selectedGuardIds);
        const conflicts = res?.error?.conflicts;
        if (Array.isArray(conflicts) && conflicts.length > 0) {
            setAssignmentConflicts(conflicts);
            return;
        }
        if (!res || res.status === 2 || res.error) {
            if (res) handleApiError(res);
            return;
        }
        toast.success(text("members_saved", "Group members updated successfully ({{count}} employees).", { count: selectedGuardIds.length }));
        onSuccess();
        closeModal();
    };

  const handleToggleGuard = (guardId: string, disabled: boolean) => {
    if (disabled) return;
    if (selectedGuardIds.includes(guardId)) {
      setSelectedGuardIds((prev) => prev.filter((id) => id !== guardId));
    } else {
      setSelectedGuardIds((prev) => [...prev, guardId]);
    }
  };

  const visibleGuards = (() => {
    const query = debouncedSearch.trim().toLowerCase();
    const merged = new Map<string, GuardOption>();
    [...pinnedGuards, ...guards].forEach((guard) => {
      const assignment = assignments.get(guard._id);
      const withAssignment = {
        ...guard,
        assignedGroupId: assignment?.groupId,
        assignedGroupName: assignment?.groupName,
      };
      const matches =
        !query ||
        withAssignment.name.toLowerCase().includes(query) ||
        (withAssignment.email || "").toLowerCase().includes(query) ||
        (withAssignment.guardNumber || "").toLowerCase().includes(query);
      if (matches) merged.set(guard._id, withAssignment);
    });
    return Array.from(merged.values()).sort((a, b) => {
      const aElsewhere = Boolean(a.assignedGroupId && a.assignedGroupId !== group?._id);
      const bElsewhere = Boolean(b.assignedGroupId && b.assignedGroupId !== group?._id);
      const assignmentOrder = Number(aElsewhere) - Number(bElsewhere);
      if (assignmentOrder !== 0) return assignmentOrder;
      return a.name.localeCompare(b.name);
    });
  })();

  const handleListScroll = (event: UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
    const nearBottom = scrollHeight - clientHeight - scrollTop < 48;
    if (!nearBottom || !hasMore || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setPage((current) => current + 1);
  };

  return (
    <Dialog
        open={isOpen}
        onOpenChange={(open) => {
            if (!open) closeModal();
        }}
    >
      <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>{text("manage_members", "Manage Members: {{name}}", { name: group?.name || "" })}</DialogTitle>
          <Badge variant="lightPrimary" className="w-fit">
            {text("selected_count", "{{count}} selected", { count: selectedGuardIds.length })}
          </Badge>
        </DialogHeader>

        {isLoadingDetails ? (
          <div className="flex items-center justify-center py-12">
            <Loader className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : (
          <>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={
                  isSsGroup
                    ? text(
                        "search_ss_members",
                        "Search site supervisors by name or email..."
                      )
                    : text(
                        "search_members",
                        "Search employees by name, email, or badge number..."
                      )
                }
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="ps-9"
              />
            </div>

            <p className="text-xs text-muted-foreground">
              {isSsGroup
                ? text(
                    "one_ss_group_note",
                    "A site supervisor can belong to only one group. Site supervisors already assigned to another group cannot be selected."
                  )
                : text(
                    "one_group_note",
                    "An employee can belong to only one group. Employees already assigned to another group cannot be selected."
                  )}
            </p>

            {assignmentConflicts.length > 0 && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
                {assignmentConflicts.map((conflict) => (
                  <p key={conflict.guardId}>
                    {text("already_assigned", "{{guard}} is already assigned to group {{group}}.", {
                      guard: conflict.guardName,
                      group: conflict.groupName,
                    })}
                  </p>
                ))}
              </div>
            )}

            <div
              className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border"
              onScroll={handleListScroll}
            >
              {visibleGuards.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  {text("no_guards_search", "No employees found matching your search.")}
                </div>
              ) : (
                visibleGuards.map((guard) => {
                  const isSelected = selectedGuardIds.includes(guard._id);
                  const conflict = assignmentConflicts.find((item) => item.guardId === guard._id);
                  const otherGroupName =
                    conflict?.groupName ||
                    (guard.assignedGroupId && guard.assignedGroupId !== group?._id
                      ? guard.assignedGroupName
                      : "");
                  const isAssignedToOther = Boolean(otherGroupName) && !isSelected;

                  return (
                    <div
                      key={guard._id}
                      onClick={() => handleToggleGuard(guard._id, Boolean(isAssignedToOther))}
                      className={cn(
                        "flex items-center justify-between gap-3 p-3 transition-colors",
                        isAssignedToOther
                          ? "cursor-not-allowed bg-muted/10 opacity-60"
                          : "cursor-pointer hover:bg-accent/10",
                        isSelected && "bg-accent/10"
                      )}
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{guard.name}</span>
                          {guard.guardNumber && (
                            <Badge variant="lightGray" size="sm" className="text-[10px]">
                              #{guard.guardNumber}
                            </Badge>
                          )}
                        </div>
                        {guard.email && (
                          <p className="text-xs text-muted-foreground">{guard.email}</p>
                        )}
                        {otherGroupName && (
                          <p className="text-xs text-amber-700 dark:text-amber-200">
                            {text("already_assigned", "{{guard}} is already assigned to group {{group}}.", {
                              guard: guard.name,
                              group: otherGroupName,
                            })}
                          </p>
                        )}
                      </div>

                      <div>
                        {isSelected ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="lightDanger"
                            className="h-8 gap-1 text-xs dark:bg-red-500/15 dark:text-red-300"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleGuard(guard._id, false);
                            }}
                          >
                            <UserMinus className="h-3.5 w-3.5" /> {text("remove", "Remove")}
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1 text-xs"
                            disabled={Boolean(isAssignedToOther)}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleGuard(guard._id, false);
                            }}
                          >
                            <UserPlus className="h-3.5 w-3.5" /> {text("add", "Add")}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          </div>
          <DialogFooter>
              <Button type="button" variant="outline" onClick={closeModal} disabled={isSaving}>
                {text("cancel", "Cancel")}
              </Button>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Loader className="me-2 h-4 w-4 animate-spin" /> {text("saving_members", "Saving Members...")}
                  </>
                ) : (
                  text("save_members", "Save Group Members")
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
