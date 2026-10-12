"use client";

import { useEffect, useMemo, useRef } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { createGuardGroup, updateGuardGroup, GuardGroupItem } from "@/actions/graceConfigAction";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { guardGroupValidationSchema } from "@/validation/validations";
import { graceText, GraceTranslate } from "./graceText";

interface Props {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    group?: GuardGroupItem | null;
    t?: GraceTranslate;
}

const ManageGroupModal = ({ isOpen, onClose, onSuccess, group, t }: Props) => {
    const text = (key: string, fallback: string) => graceText(t, key, fallback);
    const validationSchema = useMemo(() => guardGroupValidationSchema(t), [t]);
    const submitLock = useRef(false);
    const { mutateAsync: saveGroup, isLoading } = useMutation(
        async (values: { name: string; description?: string }) => {
            const payload = {
                name: values.name.trim(),
                description: values.description?.trim() || "",
            };
            if (group?._id) {
                return updateGuardGroup(group._id, payload);
            }
            return createGuardGroup(payload);
        }
    );

    const emptyValues = { name: "", description: "" };
    const formValues = {
        name: group?.name || "",
        description: group?.description || "",
    };

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: emptyValues,
        validate: createZodValidator(validationSchema),
        onSubmit: async (values) => {
            if (submitLock.current) return;
            submitLock.current = true;
            try {
            const response = await saveGroup(values);
            if (response?.status === 2 || response?.error) {
                handleApiError(response);
                if (response?.errorCode === 409) onSuccess();
                return;
            }
            toast.success(
                group?._id
                    ? text("group_updated", "Guard group updated successfully.")
                    : text("group_created", "Guard group created successfully.")
            );
            onSuccess();
            formik.resetForm({ values: emptyValues });
            onClose();
            } finally {
                submitLock.current = false;
            }
        },
    });

    const closeModal = () => {
        formik.resetForm({ values: emptyValues });
        onClose();
    };

    useEffect(() => {
        if (!isOpen) return;
        formik.resetForm({ values: formValues });
    }, [isOpen, group?._id, group?.name, group?.description]);

    return (
        <Dialog
            open={isOpen}
            onOpenChange={(open) => {
                if (!open) closeModal();
            }}
        >
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>
                        {group
                            ? text("edit_group_title", "Edit Guard Group")
                            : text("create_group_title", "Create New Guard Group")}
                    </DialogTitle>
                </DialogHeader>

                <FormikProvider value={formik}>
                    <form onSubmit={formik.handleSubmit}>
                        <div className="space-y-4 px-6 py-4">
                            <div className="space-y-1">
                                <Label className="text-sm font-medium text-foreground">{text("group_name", "Group Name")}</Label>
                                <Input
                                    name="name"
                                    value={formik.values.name}
                                    onChange={formik.handleChange}
                                    onBlur={formik.handleBlur}
                                    placeholder={text("group_name_placeholder", "e.g. Night Shift Patrol Team")}
                                />
                                {formik.touched.name && formik.errors.name && (
                                    <p className="text-sm text-red-600">{formik.errors.name}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <Label className="text-sm font-medium text-foreground">
                                    {text("description_optional", "Description (Optional)")}
                                </Label>
                                <Textarea
                                    name="description"
                                    value={formik.values.description}
                                    onChange={formik.handleChange}
                                    onBlur={formik.handleBlur}
                                    placeholder={text("description_placeholder", "Brief description of this group...")}
                                    rows={3}
                                    className="text-foreground"
                                />
                                {formik.touched.description && formik.errors.description && (
                                    <p className="text-sm text-red-600">{formik.errors.description}</p>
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
                                ) : group ? (
                                    text("save_changes", "Save Changes")
                                ) : (
                                    text("create_group", "Create Group")
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </FormikProvider>
            </DialogContent>
        </Dialog>
    );
};

export default ManageGroupModal;
