"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "react-query";
import { FormikProvider, useFormik } from "formik";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GuardSearchSelect } from "@/components/common/guard/GuardSearchSelect";
import { createGraceConfig, updateGraceConfig } from "@/actions/graceConfigAction";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { graceConfigValidationSchema } from "@/validation/validations";
import { graceText, GraceTranslate } from "./graceText";
import { useServerSearchOptions } from "./useServerSearchOptions";

interface Props {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    scopeType: "COMPANY" | "SITE" | "GROUP" | "GUARD";
    /** When scopeType is GUARD: employee vs site supervisor person picker. */
    personKind?: "guard" | "siteSupervisor";
    /** Company/Site track: UserType.GUARD (5) or SITE_SUPERVISOR (8). */
    assigneeUserType?: number;
    targetItem?: {
        id: string;
        name?: string;
        lateCheckInTime?: number;
        earlyCheckOutTime?: number;
        configId?: string;
    } | null;
    t?: GraceTranslate;
}

const AddEditGraceModal = ({
    isOpen,
    onClose,
    onSuccess,
    scopeType,
    personKind = "guard",
    assigneeUserType,
    targetItem,
    t,
}: Props) => {
    const text = (key: string, fallback: string, options?: Record<string, unknown>) =>
        graceText(t, key, fallback, options);
    const requireTarget = scopeType !== "COMPANY" && !targetItem?.id;
    const isSiteSupervisorPerson = scopeType === "GUARD" && personKind === "siteSupervisor";
    const searchKind = !isOpen || !requireTarget
        ? null
        : scopeType === "SITE"
            ? "site"
            : scopeType === "GROUP"
                ? "group"
                : isSiteSupervisorPerson
                    ? "siteSupervisor"
                    : "guard";
    const targetSearch = useServerSearchOptions(searchKind);
    const validationSchema = useMemo(
        () => graceConfigValidationSchema(requireTarget, t),
        [requireTarget, t]
    );
    const [existingRule, setExistingRule] = useState<{
        configId: string;
        notice: string;
    } | null>(null);
    const activeConfigId = existingRule?.configId || targetItem?.configId;
    const activeConfigIdRef = useRef(activeConfigId);
    activeConfigIdRef.current = activeConfigId;

    const { mutateAsync: saveGraceConfig, isLoading } = useMutation(
        async (values: { selectedTargetId?: string; lateCheckInTime: number; earlyCheckOutTime: number }) => {
            const configId = activeConfigIdRef.current;
            if (configId) {
                return updateGraceConfig(configId, {
                    lateCheckInTime: values.lateCheckInTime,
                    earlyCheckOutTime: values.earlyCheckOutTime,
                });
            }

            const payload: {
                scopeType: Props["scopeType"];
                lateCheckInTime: number;
                earlyCheckOutTime: number;
                siteManagmentId?: string;
                guardGroupId?: string;
                guardId?: string;
                assigneeUserType?: number;
            } = {
                scopeType,
                lateCheckInTime: values.lateCheckInTime,
                earlyCheckOutTime: values.earlyCheckOutTime,
            };
            if (assigneeUserType !== undefined) {
                payload.assigneeUserType = assigneeUserType;
            }
            const targetId = targetItem?.id || values.selectedTargetId;
            if (scopeType === "SITE") payload.siteManagmentId = targetId;
            if (scopeType === "GROUP") payload.guardGroupId = targetId;
            if (scopeType === "GUARD") payload.guardId = targetId;
            return createGraceConfig(payload);
        }
    );

    const formValues = useMemo(
        () => ({
            selectedTargetId: targetItem?.id || "",
            lateCheckInTime: String(targetItem?.lateCheckInTime ?? 15),
            earlyCheckOutTime: String(targetItem?.earlyCheckOutTime ?? 15),
        }),
        [targetItem?.id, targetItem?.lateCheckInTime, targetItem?.earlyCheckOutTime]
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: formValues,
        validate: createZodValidator(validationSchema),
        onSubmit: async (values) => {
            const response = await saveGraceConfig({
                selectedTargetId: values.selectedTargetId,
                lateCheckInTime: Number(values.lateCheckInTime),
                earlyCheckOutTime: Number(values.earlyCheckOutTime),
            });

            const existingId = response?.error?.existingId;
            if (response?.errorCode === 409 && existingId) {
                const late = Number(response.error.lateCheckInTime);
                const early = Number(response.error.earlyCheckOutTime);
                const notice =
                    typeof response.error.error === "string"
                        ? response.error.error
                        : text(
                              "grace_already_exists",
                              "A configuration already exists for this target. Please update the existing one."
                          );
                setExistingRule({ configId: String(existingId), notice });
                if (Number.isFinite(late)) formik.setFieldValue("lateCheckInTime", String(late));
                if (Number.isFinite(early)) formik.setFieldValue("earlyCheckOutTime", String(early));
                toast.info(notice);
                return;
            }

            if (response?.status === 2 || response?.error) {
                handleApiError(response);
                return;
            }

            toast.success(
                activeConfigIdRef.current
                    ? text("grace_updated", "Grace configuration updated successfully.")
                    : text("grace_created", "Grace configuration created successfully.")
            );
            onSuccess();
            onClose();
        },
    });

    const closeModal = () => {
        onClose();
    };

    useEffect(() => {
        setExistingRule(null);
    }, [isOpen, scopeType, targetItem?.id, targetItem?.configId]);

    const selectedTargetName =
        targetItem?.name ||
        targetSearch.options.find((option) => option._id === formik.values.selectedTargetId)?.name;

    const getScopeTitle = () => {
        const editingName = activeConfigId ? selectedTargetName : targetItem?.name;
        switch (scopeType) {
            case "COMPANY":
                return text("company_policy_title", "Company Default Grace Policy");
            case "SITE":
                return editingName
                    ? text("site_override_named", "Site Override: {{name}}", { name: editingName })
                    : text("add_site_grace_title", "Add Site Grace Override");
            case "GROUP":
                return editingName
                    ? text("group_override_named", "Group Override: {{name}}", { name: editingName })
                    : text("add_group_override", "Add Employee Group Grace Override");
            case "GUARD":
                if (isSiteSupervisorPerson) {
                    return editingName
                        ? text("ss_override_named", "Site Supervisor Override: {{name}}", {
                              name: editingName,
                          })
                        : text("add_ss_grace_title", "Add Site Supervisor Grace Override");
                }
                return editingName
                    ? text("guard_override_named", "Employee Override: {{name}}", { name: editingName })
                    : text("add_guard_grace_title", "Add Employee Grace Override");
        }
    };

    const targetLabel =
        scopeType === "SITE"
            ? text("site", "Site")
            : scopeType === "GROUP"
                ? text("group", "Group")
                : isSiteSupervisorPerson
                    ? text("site_supervisor", "Site Supervisor")
                    : text("guard", "Employee");

    return (
        <Dialog
            open={isOpen}
            onOpenChange={(open) => {
                if (!open) closeModal();
            }}
        >
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{getScopeTitle()}</DialogTitle>
                </DialogHeader>

                <FormikProvider value={formik}>
                    <form onSubmit={formik.handleSubmit}>
                        <div className="space-y-4 overflow-visible px-6 py-4">
                            {existingRule?.notice && (
                                <p className="rounded-lg border border-border bg-accent/10 px-3 py-2 text-sm text-foreground">
                                    {existingRule.notice}
                                </p>
                            )}
                            {requireTarget && (
                                <div className="space-y-1">
                                    <Label className="text-sm font-medium text-foreground">
                                        {text("select_target_label", "Select {{target}}", { target: targetLabel })}
                                    </Label>
                                    <GuardSearchSelect
                                        guards={targetSearch.options}
                                        value={formik.values.selectedTargetId}
                                        onChange={(value) => {
                                            formik.setFieldValue("selectedTargetId", value);
                                            setExistingRule(null);
                                        }}
                                        placeholder={text("choose_target", "Choose {{target}}...", { target: targetLabel.toLowerCase() })}
                                        searchPlaceholder={text("search_target", "Search {{target}}", { target: targetLabel.toLowerCase() })}
                                        noResultsText={text("no_target", "No {{target}} found", { target: targetLabel.toLowerCase() })}
                                        containerClassName="w-full"
                                        triggerClassName="w-full"
                                        remote
                                        isLoading={targetSearch.isLoading && targetSearch.options.length === 0}
                                        onSearchChange={targetSearch.onSearchChange}
                                        onListEnd={targetSearch.onListEnd}
                                    />
                                    {formik.touched.selectedTargetId && formik.errors.selectedTargetId && (
                                        <p className="text-sm text-red-600">{formik.errors.selectedTargetId}</p>
                                    )}
                                </div>
                            )}

                            <div className="space-y-1">
                                <Label className="text-sm font-medium text-foreground">
                                    {text("late_field", "Late Check-In Grace (Minutes)")}
                                </Label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={240}
                                    name="lateCheckInTime"
                                    value={formik.values.lateCheckInTime}
                                    onChange={formik.handleChange}
                                    onBlur={formik.handleBlur}
                                    placeholder={text("minutes_example", "e.g. 15")}
                                />
                                {formik.touched.lateCheckInTime && formik.errors.lateCheckInTime ? (
                                    <p className="text-sm text-red-600">{formik.errors.lateCheckInTime}</p>
                                ) : (
                                    <p className="text-xs text-muted-foreground">
                                        {text(
                                            "late_help",
                                            "Employees checking in within this period after shift start will not be marked late (0–240 mins)."
                                        )}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <Label className="text-sm font-medium text-foreground">
                                    {text("early_field", "Early Check-Out Grace (Minutes)")}
                                </Label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={240}
                                    name="earlyCheckOutTime"
                                    value={formik.values.earlyCheckOutTime}
                                    onChange={formik.handleChange}
                                    onBlur={formik.handleBlur}
                                    placeholder={text("minutes_example", "e.g. 15")}
                                />
                                {formik.touched.earlyCheckOutTime && formik.errors.earlyCheckOutTime ? (
                                    <p className="text-sm text-red-600">{formik.errors.earlyCheckOutTime}</p>
                                ) : (
                                    <p className="text-xs text-muted-foreground">
                                        {text(
                                            "early_help",
                                            "Employees checking out within this period before scheduled shift end will not trigger an early departure warning (0–240 mins)."
                                        )}
                                    </p>
                                )}
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={closeModal} disabled={isLoading}>
                                {text("cancel", "Cancel")}
                            </Button>
                            <Button type="submit" disabled={isLoading || formik.isSubmitting}>
                                {isLoading || formik.isSubmitting ? (
                                    <>
                                        <Loader className="me-2 h-4 w-4 animate-spin" /> {text("saving", "Saving...")}
                                    </>
                                ) : (
                                    text("save_configuration", "Save Configuration")
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </FormikProvider>
            </DialogContent>
        </Dialog>
    );
};

export default AddEditGraceModal;
