"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "react-query";
import { toast } from "react-toastify";
import {
  getCheckedInGuardsForSelfieReminderApi,
  sendSelfieReminderApi,
} from "@/actions/selfieReminderAction";
import { SelfieReminderTargetType } from "@/helpers/selfieReminderTypes";
import { sitesList } from "@/actions/siteAction";
import { handleApiError } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ChevronDown } from "lucide-react";

type Option = { value: string; label: string };

const InlineSelect = ({
  value,
  placeholder,
  options,
  onChange,
  disabled,
}: {
  value: string;
  placeholder: string;
  options: Option[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value)?.label;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  return (
    <div ref={rootRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-transparent px-3 text-sm text-start disabled:opacity-50"
      >
        <span className={selected ? "" : "text-muted-foreground"}>{selected || placeholder}</span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
      </button>
      {open ? (
        <div className="mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-border bg-card p-1 shadow-md">
          {options.length ? (
            options.map((option) => (
              <button
                key={option.value}
                type="button"
                className="flex w-full rounded-sm px-3 py-2 text-start text-sm hover:bg-primary/20"
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
              >
                {option.label}
              </button>
            ))
          ) : (
            <p className="px-3 py-2 text-sm text-muted-foreground">No data</p>
          )}
        </div>
      ) : null}
    </div>
  );
};

const InlineMultiSelect = ({
  values,
  placeholder,
  options,
  onChange,
  disabled,
  emptyLabel,
}: {
  values: string[];
  placeholder: string;
  options: Option[];
  onChange: (values: string[]) => void;
  disabled?: boolean;
  emptyLabel: string;
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedLabels = options
    .filter((option) => values.includes(option.value))
    .map((option) => option.label);
  const summary =
    selectedLabels.length === 0
      ? placeholder
      : selectedLabels.length <= 2
        ? selectedLabels.join(", ")
        : `${selectedLabels.length} selected`;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const toggle = (value: string, checked: boolean) => {
    onChange(
      checked
        ? Array.from(new Set([...values, value]))
        : values.filter((id) => id !== value)
    );
  };

  return (
    <div ref={rootRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-transparent px-3 text-sm text-start disabled:opacity-50"
      >
        <span className={selectedLabels.length ? "truncate" : "text-muted-foreground"}>
          {summary}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
      </button>
      {open ? (
        <div className="mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-border bg-card p-2 shadow-md space-y-1">
          {options.length ? (
            options.map((option) => {
              const checked = values.includes(option.value);
              return (
                <label
                  key={option.value}
                  className="flex items-center gap-2.5 rounded-sm px-2 py-2 text-sm cursor-pointer hover:bg-primary/20"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(v) => toggle(option.value, Boolean(v))}
                  />
                  <span className="leading-none">{option.label}</span>
                </label>
              );
            })
          ) : (
            <p className="px-2 py-2 text-sm text-muted-foreground">{emptyLabel}</p>
          )}
        </div>
      ) : null}
    </div>
  );
};

type Props = {
  open: boolean;
  onClose: () => void;
  onSent: () => void;
  t: (key: string, options?: Record<string, unknown>) => string;
};

const SendSelfieReminderModal = ({ open, onClose, onSent, t }: Props) => {
  const [targetType, setTargetType] = useState<string>(String(SelfieReminderTargetType.GUARD));
  const [targetId, setTargetId] = useState("");
  const [selectedSiteIds, setSelectedSiteIds] = useState<string[]>([]);
  const [selectedGuardIds, setSelectedGuardIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [selectionError, setSelectionError] = useState("");

  const typeNum = Number(targetType);
  const emptyLabel = t("selfie_reminder.no_checked_in_guards");

  const targetOptions = useMemo(
    () => [
      {
        value: String(SelfieReminderTargetType.GUARD),
        label: t("selfie_reminder.target_guard"),
      },
      {
        value: String(SelfieReminderTargetType.GUARD_GROUP),
        label: t("selfie_reminder.target_guard_group"),
      },
      {
        value: String(SelfieReminderTargetType.SITE),
        label: t("selfie_reminder.target_site"),
      },
      {
        value: String(SelfieReminderTargetType.SITES),
        label: t("selfie_reminder.target_multiple_sites"),
      },
    ],
    [t]
  );

  const { data: guards = [] } = useQuery(
    ["sendSelfieCheckedInGuards", open, typeNum],
    async () => {
      const response = await getCheckedInGuardsForSelfieReminderApi();
      if (response?.status === 2) {
        handleApiError(response);
        return [];
      }
      return (response?.data as { _id?: string; name?: string }[]) || [];
    },
    {
      enabled:
        open &&
        (typeNum === SelfieReminderTargetType.GUARD ||
          typeNum === SelfieReminderTargetType.GUARD_GROUP),
      staleTime: 0,
      cacheTime: 0,
    }
  );

  const { data: sites = [] } = useQuery(
    ["sendSelfieSites"],
    async () => {
      const response = await sitesList({ page: 1, limit: 500 });
      if (response?.status === 2) {
        handleApiError(response);
        return [];
      }
      return (response?.data as { _id: string; name: string }[]) || [];
    },
    {
      enabled:
        open &&
        (typeNum === SelfieReminderTargetType.SITE || typeNum === SelfieReminderTargetType.SITES),
      staleTime: 60_000,
    }
  );

  const guardOptions = useMemo(
    () =>
      guards
        .map((g) => {
          const id = String(g._id || "");
          const name = String(g.name || id);
          return { id, name };
        })
        .filter((g) => g.id),
    [guards]
  );

  const reset = () => {
    setTargetType(String(SelfieReminderTargetType.GUARD));
    setTargetId("");
    setSelectedSiteIds([]);
    setSelectedGuardIds([]);
    setSelectionError("");
  };

  const handleClose = () => {
    if (submitting) return;
    reset();
    onClose();
  };

  const toggleSite = (siteId: string, checked: boolean) => {
    setSelectionError("");
    setSelectedSiteIds((prev) =>
      checked ? Array.from(new Set([...prev, siteId])) : prev.filter((id) => id !== siteId)
    );
  };

  const handleSubmit = async () => {
    try {
      setSubmitting(true);
      setSelectionError("");
      let payload:
        | {
            targetType: SelfieReminderTargetType;
            targetId?: string;
            siteIds?: string[];
            guardIds?: string[];
          }
        | null = null;

      if (typeNum === SelfieReminderTargetType.SITES) {
        if (selectedSiteIds.length < 1) {
          setSelectionError(t("selfie_reminder.site_ids_required"));
          return;
        }
        payload = { targetType: SelfieReminderTargetType.SITES, siteIds: selectedSiteIds };
      } else if (typeNum === SelfieReminderTargetType.GUARD_GROUP) {
        if (selectedGuardIds.length < 1) {
          setSelectionError(t("selfie_reminder.guards_required"));
          return;
        }
        payload = {
          targetType: SelfieReminderTargetType.GUARD,
          guardIds: selectedGuardIds,
          ...(selectedGuardIds.length === 1 ? { targetId: selectedGuardIds[0] } : {}),
        };
      } else {
        if (!targetId) {
          setSelectionError(t("selfie_reminder.select_target"));
          return;
        }
        payload = { targetType: typeNum as SelfieReminderTargetType, targetId };
      }

      const response = await sendSelfieReminderApi(payload);
      if (response?.status === 2) {
        handleApiError(response);
        return;
      }
      toast.success(response?.message || t("selfie_reminder.sent_successfully"));
      reset();
      onSent();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => (!v ? handleClose() : undefined)}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col overflow-hidden p-0">
        <DialogHeader>
          <DialogTitle>{t("selfie_reminder.send_reminder")}</DialogTitle>
        </DialogHeader>

        <div className="dialog-body min-h-0 flex-1 overflow-y-auto space-y-4 px-6 py-4">
          <div className="flex flex-col gap-1.5">
            <Label className="text-sm font-medium text-muted-foreground">
              {t("selfie_reminder.target_type")}
            </Label>
            <InlineSelect
              value={targetType}
              placeholder={t("selfie_reminder.target_type")}
              options={targetOptions}
              onChange={(v) => {
                setTargetType(v);
                setTargetId("");
                setSelectedSiteIds([]);
                setSelectedGuardIds([]);
                setSelectionError("");
              }}
            />
          </div>

          {typeNum === SelfieReminderTargetType.GUARD && (
            <div className="flex flex-col gap-1.5">
              <Label className="text-sm font-medium text-muted-foreground">
                {t("selfie_reminder.select_guard")}
              </Label>
              <InlineSelect
                value={targetId}
                placeholder={t("selfie_reminder.select_guard")}
                options={guardOptions.map((g) => ({ value: g.id, label: g.name }))}
                onChange={(v) => {
                  setSelectionError("");
                  setTargetId(v);
                }}
              />
              {selectionError ? (
                <p className="text-sm text-destructive">{selectionError}</p>
              ) : null}
            </div>
          )}

          {typeNum === SelfieReminderTargetType.GUARD_GROUP && (
            <div className="flex flex-col gap-1.5">
              <Label className="text-sm font-medium text-muted-foreground">
                {t("selfie_reminder.select_guards")}
              </Label>
              <InlineMultiSelect
                values={selectedGuardIds}
                placeholder={t("selfie_reminder.select_guards")}
                options={guardOptions.map((g) => ({ value: g.id, label: g.name }))}
                onChange={(values) => {
                  setSelectionError("");
                  setSelectedGuardIds(values);
                }}
                emptyLabel={emptyLabel}
              />
              {selectionError ? (
                <p className="text-sm text-destructive">{selectionError}</p>
              ) : null}
            </div>
          )}

          {typeNum === SelfieReminderTargetType.SITE && (
            <div className="flex flex-col gap-1.5">
              <Label className="text-sm font-medium text-muted-foreground">
                {t("selfie_reminder.select_site")}
              </Label>
              <InlineSelect
                value={targetId}
                placeholder={t("selfie_reminder.select_site")}
                options={sites.map((s) => ({ value: s._id, label: s.name }))}
                onChange={(v) => {
                  setSelectionError("");
                  setTargetId(v);
                }}
              />
              {selectionError ? (
                <p className="text-sm text-destructive">{selectionError}</p>
              ) : null}
            </div>
          )}

          {typeNum === SelfieReminderTargetType.SITES && (
            <div className="flex flex-col gap-1.5">
              <Label className="text-sm font-medium text-muted-foreground">
                {t("selfie_reminder.select_sites")}
              </Label>
              <div
                className={`max-h-48 overflow-y-auto rounded-md border p-3 space-y-2.5 ${
                  selectionError ? "border-destructive" : "border-input"
                }`}
              >
                {sites.map((s) => {
                  const checked = selectedSiteIds.includes(s._id);
                  return (
                    <label
                      key={s._id}
                      className="flex items-center gap-2.5 text-sm cursor-pointer"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) => toggleSite(s._id, Boolean(v))}
                      />
                      <span className="leading-none">{s.name}</span>
                    </label>
                  );
                })}
                {!sites.length ? (
                  <p className="text-sm text-muted-foreground py-1">{emptyLabel}</p>
                ) : null}
              </div>
              {selectionError ? (
                <p className="text-sm text-destructive">{selectionError}</p>
              ) : selectedSiteIds.length > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {selectedSiteIds.length}{" "}
                  {selectedSiteIds.length === 1
                    ? t("selfie_reminder.target_site")
                    : t("selfie_reminder.target_multiple_sites")}
                </p>
              ) : null}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={submitting}>
            {t("common.cancel")}
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting
              ? t("common.sending")
              : t("selfie_reminder.send_reminder")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SendSelfieReminderModal;
