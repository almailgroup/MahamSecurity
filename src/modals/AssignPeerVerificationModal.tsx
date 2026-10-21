"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MultiSelect } from "@/components/ui/multi-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  assignPeerVerificationApi,
  getCheckedInGuardsApi,
  getPeerVerificationColleaguesApi,
  getPeerVerificationSitesApi,
  reassignPeerVerificationApi,
} from "@/actions/peerVerificationAction";
import { handleApiError } from "@/lib/validation";

type GuardOption = { id: string; name: string };

type AssignPeerVerificationModalProps = {
  open: boolean;
  onClose: () => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  presetGuard?: GuardOption | null;
  reassignId?: string | null;
};

const AssignPeerVerificationModal = ({
  open,
  onClose,
  t,
  presetGuard,
  reassignId,
}: AssignPeerVerificationModalProps) => {
  const queryClient = useQueryClient();
  const [siteId, setSiteId] = useState("");
  const [guardId, setGuardId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [deadlineMinutes, setDeadlineMinutes] = useState("30");
  const [submitting, setSubmitting] = useState(false);
  const [colleaguesError, setColleaguesError] = useState("");

  const lockedGuard = Boolean(presetGuard?.id) && !reassignId;

  useEffect(() => {
    if (!open) return;
    setSiteId("");
    setGuardId(presetGuard?.id || "");
    setSelected([]);
    setDeadlineMinutes("30");
    setColleaguesError("");
  }, [open, presetGuard?.id, reassignId]);

  const { data: sites = [] } = useQuery(
    ["peerVerificationSites", open],
    async () => {
      const response = await getPeerVerificationSitesApi();
      if (response?.status === 2) {
        handleApiError(response);
        return [];
      }
      return (response?.data as { _id: string; name: string }[]) || [];
    },
    { enabled: open && !reassignId && !lockedGuard }
  );

  useEffect(() => {
    if (!open || reassignId || lockedGuard || siteId || sites.length !== 1) return;
    setSiteId(sites[0]._id);
  }, [open, reassignId, lockedGuard, siteId, sites]);

  const { data: guards = [], isFetched: guardsFetched, isFetching: guardsFetching } = useQuery(
    ["peerVerificationCheckedInGuards", siteId],
    async () => {
      const response = await getCheckedInGuardsApi(siteId);
      if (response?.status === 2) {
        handleApiError(response);
        return [];
      }
      return (response?.data as { _id: string; name: string }[]) || [];
    },
    { enabled: open && !reassignId && !lockedGuard && !!siteId }
  );
  const guardsPending = Boolean(siteId) && (!guardsFetched || (guardsFetching && guards.length === 0));

  useEffect(() => {
    if (!open || reassignId || lockedGuard || guardId || !presetGuard?.id) return;
    if (guards.some((guard) => guard._id === presetGuard.id)) {
      setGuardId(presetGuard.id);
    }
  }, [open, reassignId, lockedGuard, guardId, presetGuard?.id, guards]);

  const parsedMinutes = Number(deadlineMinutes);
  const deadlineValid =
    Number.isInteger(parsedMinutes) && parsedMinutes >= 5 && parsedMinutes <= 240;

  const { data: colleagueLookup, isFetching } = useQuery(
    ["peerVerificationColleagues", guardId, reassignId || "", lockedGuard ? "" : siteId],
    async () => {
      const response = await getPeerVerificationColleaguesApi(
        guardId,
        reassignId || undefined,
        reassignId || lockedGuard ? undefined : siteId
      );
      if (response?.status === 2) {
        handleApiError(response);
        const errorText =
          typeof response?.error === "string"
            ? response.error
            : response?.error?.error || t("peer_verification.no_checked_in_guards");
        return { siteId: "", colleagues: [] as { _id: string; name: string }[], errorText };
      }
      return {
        siteId: String(response?.data?.siteId || ""),
        colleagues: (response?.data?.colleagues as { _id: string; name: string }[]) || [],
        errorText: "",
      };
    },
    { enabled: open && !!guardId && (!!reassignId || !!siteId || lockedGuard) }
  );
  const colleagues = colleagueLookup?.colleagues || [];
  const selectedColleagueIds = selected.filter((id) =>
    colleagues.some((colleague) => colleague._id === id)
  );
  const canAssign =
    Boolean(guardId) &&
    selectedColleagueIds.length > 0 &&
    deadlineValid &&
    Boolean(reassignId || siteId);

  useEffect(() => {
    if (!open || !lockedGuard || !colleagueLookup?.siteId) return;
    setSiteId(colleagueLookup.siteId);
  }, [open, lockedGuard, colleagueLookup?.siteId]);

  const colleagueIdsKey = colleagues.map((colleague) => colleague._id).join(",");
  useEffect(() => {
    const allowed = new Set(colleagueIdsKey ? colleagueIdsKey.split(",") : []);
    setSelected((current) => {
      const next = current.filter((id) => allowed.has(id));
      if (next.length === current.length && next.every((id, index) => id === current[index])) {
        return current;
      }
      return next;
    });
  }, [colleagueIdsKey]);

  const submit = async () => {
    if (!guardId || (!reassignId && !siteId) || !deadlineValid) return;
    if (selectedColleagueIds.length === 0) {
      const message = t("peer_verification.colleagues_required");
      setColleaguesError(message);
      toast.error(message);
      return;
    }
    setColleaguesError("");
    setSubmitting(true);
    const response = reassignId
      ? await reassignPeerVerificationApi(reassignId, {
          colleagueIds: selectedColleagueIds,
          deadlineMinutes: parsedMinutes,
        })
      : await assignPeerVerificationApi({
          siteId,
          guardId,
          colleagueIds: selectedColleagueIds,
          deadlineMinutes: parsedMinutes,
        });
    setSubmitting(false);
    if (response?.status === 2) {
      handleApiError(response);
      return;
    }
    toast.success(response?.message || t("peer_verification.assign"));
    queryClient.invalidateQueries(["peerVerifications"]);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[90vh] max-w-lg flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>
            {reassignId ? t("peer_verification.assign_again") : t("peer_verification.assign")}
          </DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-4 pt-5">
          {reassignId || lockedGuard ? (
            <div>
              <Label>{t("peer_verification.guard")}</Label>
              <p className="mt-1 text-sm">{presetGuard?.name || "-"}</p>
            </div>
          ) : (
            <>
              <div>
                <Label>{t("peer_verification.select_site")}</Label>
                <Select
                  value={siteId || undefined}
                  onValueChange={(value) => {
                    setSiteId(value);
                    setGuardId("");
                    setSelected([]);
                  }}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder={t("peer_verification.select_site")} />
                  </SelectTrigger>
                  <SelectContent className="z-[60]" showSearch searchPlaceholder={t("peer_verification.search_site")}>
                    <SelectGroup>
                      {sites.map((site) => (
                        <SelectItem key={site._id} value={site._id}>
                          {site.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t("peer_verification.select_guard")}</Label>
                <Select
                  value={guardId || undefined}
                  disabled={!siteId || guardsPending}
                  onValueChange={(value) => {
                    setGuardId(value);
                    setSelected([]);
                  }}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue
                      placeholder={
                        guardsPending
                          ? t("common.loading") || "Loading..."
                          : t("peer_verification.select_guard")
                      }
                    />
                  </SelectTrigger>
                  <SelectContent
                    className="z-[60]"
                    showSearch={guards.length > 0}
                    searchPlaceholder={t("peer_verification.search_guard")}
                    noResultsText={t("peer_verification.guard_not_found")}
                  >
                    <SelectGroup>
                      {guards.map((guard) => (
                        <SelectItem key={guard._id} value={guard._id}>
                          {guard.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {siteId && !guardsPending && guards.length === 0 ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("peer_verification.no_checked_in_guards")}
                  </p>
                ) : null}
              </div>
            </>
          )}
          <div>
            <Label>{t("peer_verification.select_colleagues")}</Label>
            {!guardId ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {reassignId || siteId
                  ? t("peer_verification.select_guard")
                  : t("peer_verification.select_site")}
              </p>
            ) : isFetching ? (
              <p className="mt-2 text-sm text-muted-foreground">{t("common.loading") || "Loading..."}</p>
            ) : colleagueLookup?.errorText ? (
              <p className="mt-2 text-sm text-muted-foreground">{colleagueLookup.errorText}</p>
            ) : colleagues.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">{t("peer_verification.no_colleagues")}</p>
            ) : (
              <div className="mt-2">
                <MultiSelect
                  options={colleagues.map((colleague) => ({
                    _id: colleague._id,
                    title: colleague.name,
                  }))}
                  value={selectedColleagueIds}
                  onChange={(value) => {
                    setSelected(value);
                    if (value.length > 0) setColleaguesError("");
                  }}
                  placeholder={t("peer_verification.select_colleagues")}
                  disabled={submitting}
                  className={colleaguesError ? "border-red-500" : undefined}
                />
              </div>
            )}
            {colleaguesError ? (
              <p className="mt-1 text-sm text-destructive">{colleaguesError}</p>
            ) : null}
          </div>
          <div>
            <Label htmlFor="peer-deadline">{t("peer_verification.deadline_minutes")}</Label>
            <Input
              id="peer-deadline"
              type="number"
              min={5}
              max={240}
              value={deadlineMinutes}
              onChange={(event) => setDeadlineMinutes(event.target.value)}
              className="mt-1"
            />
            {!deadlineValid ? (
              <p className="mt-1 text-sm text-destructive">{t("peer_verification.deadline_range")}</p>
            ) : null}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {t("common.cancel") || "Cancel"}
          </Button>
          <Button onClick={submit} disabled={submitting || !canAssign}>
            {t("peer_verification.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AssignPeerVerificationModal;
