"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FC, useEffect, useState } from "react";
import { FormikProvider, useFormik } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import { createDeliveryType, updateDeliveryType } from "@/actions/deliveryAction";
import { deliveryTypeValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { cn } from "@/lib/utils";
import { LANG_TABS, LangKey, resolveMultiLang } from "@/utils/multiLangUtils";

interface EditTypeData {
    _id?: string;
    title?: unknown;
}

interface Props {
    open: boolean;
    close: () => void;
    editData: EditTypeData | null;
    t: (key: string) => string;
}

const emptyTitle = () => ({ en: "", hi: "", ar: "", ur: "" });

const LangTabBar = ({
    active,
    onChange,
    errors,
}: {
    active: LangKey;
    onChange: (lang: LangKey) => void;
    errors?: Record<string, string>;
}) => (
    <div className="mb-2 flex gap-1">
        {LANG_TABS.map(({ key, label, fullLabel }) => {
            const hasError = !!errors?.[key];
            return (
                <button
                    key={key}
                    type="button"
                    title={fullLabel}
                    onClick={() => onChange(key)}
                    className={cn(
                        "rounded-md border px-3 py-1 text-xs font-medium transition-colors",
                        active === key
                            ? "border-primary bg-primary text-white shadow-sm dark:text-white"
                            : "border-input bg-background text-muted-foreground hover:border-primary hover:text-primary",
                        hasError && active !== key && "border-red-500"
                    )}
                >
                    {label}
                </button>
            );
        })}
    </div>
);

const DeliveryTypeModal: FC<Props> = ({ open, close, editData, t }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const [activeTitleLang, setActiveTitleLang] = useState<LangKey>("en");

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            _id: editData?._id || "",
            title: resolveMultiLang(editData?.title),
        },
        validateOnBlur: true,
        validateOnChange: true,
        validate: createZodValidator(deliveryTypeValidationSchema(t)),
        onSubmit: async (values) => {
            setBtnLoading(true);
            const payload = {
                title: {
                    en: values.title.en.trim(),
                    hi: values.title.hi.trim(),
                    ar: values.title.ar.trim(),
                    ur: values.title.ur.trim(),
                },
            };
            if (editData) await editType({ _id: values._id, ...payload });
            else await addType(payload);
        },
    });

    const refreshLists = () => {
        queryClient.invalidateQueries(["deliveryTypeList"]);
        queryClient.invalidateQueries(["deliveryTypesActive"]);
    };

    const { mutateAsync: addType } = useMutation(
        async (data: { title: Record<LangKey, string> }) => createDeliveryType(data),
        {
            onSuccess: (data) => {
                if (data?.status === 2) handleApiError(data?.error, formik.setFieldError);
                else {
                    toast.success(data?.message || t("delivery.type_saved"));
                    handleClose();
                    refreshLists();
                }
                setBtnLoading(false);
            },
            onError: () => setBtnLoading(false),
        }
    );

    const { mutateAsync: editType } = useMutation(
        async (data: { _id: string; title: Record<LangKey, string> }) => updateDeliveryType(data),
        {
            onSuccess: (data) => {
                if (data?.status === 2) handleApiError(data?.error, formik.setFieldError);
                else {
                    toast.success(data?.message || t("delivery.type_saved"));
                    handleClose();
                    refreshLists();
                }
                setBtnLoading(false);
            },
            onError: () => setBtnLoading(false),
        }
    );

    const handleClose = () => {
        close();
        formik.resetForm({ values: { _id: "", title: emptyTitle() } });
        setActiveTitleLang("en");
        setBtnLoading(false);
    };

    useEffect(() => {
        if (!open) return;
        formik.resetForm({
            values: {
                _id: editData?._id || "",
                title: resolveMultiLang(editData?.title),
            },
        });
        setActiveTitleLang("en");
        setBtnLoading(false);
    }, [open, editData?._id]);

    useHeadlessDialogEscapeClose(open, handleClose);

    const titleErrors = formik.errors.title as Record<string, string> | undefined;

    return (
        <Dialog
            open={open}
            onOpenChange={(isOpen) => {
                if (!isOpen) handleClose();
            }}
        >
            <DialogContent className="max-w-md overflow-hidden">
                <DialogHeader>
                    <DialogTitle>{editData ? t("delivery.edit_type") : t("delivery.add_type")}</DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={(event) => event.preventDefault()} className="flex flex-col">
                            <div className="space-y-4 px-6 pb-4 pt-5">
                                <div>
                                    <label className="mb-2 block text-sm font-semibold">
                                        {t("delivery.type_name")}
                                        <span className="text-red-500">*</span>
                                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                                            ({t("delivery.all_languages_required")})
                                        </span>
                                    </label>
                                    <LangTabBar active={activeTitleLang} onChange={setActiveTitleLang} errors={titleErrors} />
                                    {LANG_TABS.map(({ key, fullLabel }) => (
                                        <div key={key} className={activeTitleLang === key ? "block" : "hidden"}>
                                            <Input
                                                type="text"
                                                maxLength={50}
                                                placeholder={`${t("delivery.enter_type")} (${fullLabel})`}
                                                value={formik.values.title[key] ?? ""}
                                                onChange={(event) =>
                                                    formik.setFieldValue(`title.${key}`, event.target.value)
                                                }
                                                dir={key === "ar" || key === "ur" ? "rtl" : "ltr"}
                                                className={`h-11 w-full rounded-lg ${titleErrors?.[key] ? "border-red-500" : ""}`}
                                            />
                                            {titleErrors?.[key] && (
                                                <span className="block pt-1 text-sm text-red-600">{titleErrors[key]}</span>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <DialogFooter>
                                <Button
                                    type="button"
                                    disabled={btnLoading}
                                    className="h-11 w-full rounded-xl font-semibold"
                                    onClick={async () => {
                                        const errors = await formik.validateForm();
                                        formik.setTouched({
                                            title: { en: true, hi: true, ar: true, ur: true },
                                        } as never);
                                        const nextTitleErrors = (errors as { title?: Record<string, string> }).title;
                                        if (nextTitleErrors) {
                                            const firstTitleLang = LANG_TABS.find(({ key }) => nextTitleErrors[key]);
                                            if (firstTitleLang) setActiveTitleLang(firstTitleLang.key);
                                        }
                                        if (Object.keys(errors).length > 0) return;
                                        formik.handleSubmit();
                                    }}
                                >
                                    {btnLoading ? (
                                        <Loader className="h-5 w-5 animate-spin" />
                                    ) : editData ? (
                                        t("common.update")
                                    ) : (
                                        t("common.submit")
                                    )}
                                </Button>
                            </DialogFooter>
                        </form>
                    </FormikProvider>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default DeliveryTypeModal;
