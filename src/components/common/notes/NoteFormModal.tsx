"use client";

import { useEffect, useMemo } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { Loader, ChevronLeft } from "lucide-react";
import { toast } from "react-toastify";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addNoteApi } from "@/actions/authAction";
import { UserType } from "@/actions/clientCommon";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { EmployeeNoteValidationSchema } from "@/validation/validations";

interface NoteFormModalProps {
    open: boolean;
    close: () => void;
    noteApiUserType: number;
    siteId?: string;
    companyId?: string;
    userId: string;
    userType?: number;
    t: (key: string) => string;
    onSuccess: () => void;
}

const FIELD_ERROR_CLASS = "text-red-600 text-md mt-1";

const getAddButtonLabelKey = (noteApiUserType: number): string => {
    if (noteApiUserType === UserType.SITES) return "notes.add_site_note";
    if (noteApiUserType === UserType.COMPANY) return "notes.add_company_note";
    if (noteApiUserType === UserType.ADMIN) return "notes.add_admin_note";
    return "notes.add_note";
};

export const NoteFormModal = ({
    open,
    close,
    noteApiUserType,
    siteId,
    companyId,
    userId,
    userType,
    t,
    onSuccess,
}: NoteFormModalProps) => {
    const validationSchema = useMemo(() => EmployeeNoteValidationSchema(t), [t]);

    const formik = useFormik({
        initialValues: {
            title: "",
            description: "",
        },
        validate: createZodValidator(validationSchema),
        onSubmit: async (values, { resetForm }) => {
            const payload = {
                title: values.title.trim(),
                description: values.description.trim(),
                noteType: noteApiUserType,
                createdByType: userType ?? UserType.COMPANY,
                createdById: userId,
                ...(siteId ? { siteId } : {}),
                ...(companyId ? { companyId } : {}),
            };

            const response = await addNoteApi(payload);

            if (response?.status === 2) {
                handleApiError(response);
                return;
            }

            toast.success(t("notes.add_success"));
            resetForm();
            onSuccess();
            close();
        },
    });

    useEffect(() => {
        if (!open) {
            formik.resetForm();
        }
    }, [open]);

    if (!open) {
        return null;
    }

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-lg">
                <div className="flex items-center justify-between px-4 py-4 bg-background border-b shrink-0">
                    <Button variant="ghost" size="icon-sm" onClick={close} className="-ml-1">
                        <ChevronLeft size={20} />
                    </Button>
                    <span className="font-bold text-lg">{t(getAddButtonLabelKey(noteApiUserType))}</span>
                    <div className="w-8" />
                </div>

                <FormikProvider value={formik}>
                    <form
                        onSubmit={formik.handleSubmit}
                        className="overflow-y-auto flex-1 px-4 pb-4 pt-3 custom-scrollbar space-y-4"
                    >
                        <div>
                            <label className="text-sm font-medium text-foreground">
                                {t("notes.title")}{" "}
                                <span className="text-red-600">*</span>
                            </label>
                            <Input
                                name="title"
                                value={formik.values.title}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                placeholder={t("notes.enter_title")}
                                className="mt-1"
                            />
                            <ErrorMessage name="title" component="div" className={FIELD_ERROR_CLASS} />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-foreground">
                                {t("notes.description")}{" "}
                                <span className="text-red-600">*</span>
                            </label>
                            <Textarea
                                name="description"
                                value={formik.values.description}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                placeholder={t("notes.enter_description")}
                                className="mt-1 min-h-[120px]"
                            />
                            <ErrorMessage name="description" component="div" className={FIELD_ERROR_CLASS} />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="outline" onClick={close}>
                                {t("common.cancel")}
                            </Button>
                            <Button type="submit" disabled={formik.isSubmitting}>
                                {formik.isSubmitting && (
                                    <Loader className="mr-2 h-4 w-4 animate-spin" />
                                )}
                                {t("common.save")}
                            </Button>
                        </div>
                    </form>
                </FormikProvider>
            </DialogContent>
        </Dialog>
    );
};
