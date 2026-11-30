"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FC, useState } from "react";
import { FormikProvider, useFormik } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import {
  createPenaltyOptionApi,
  updatePenaltyOptionApi,
} from "@/actions/penaltyOptionAction";
import { penaltyOptionValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { cn } from "@/lib/utils";
import { LANG_TABS, LangKey, resolveMultiLang } from "@/utils/multiLangUtils";

interface EditOptionData {
  _id?: string;
  optionId?: string;
  title?: any;
  amount?: number;
}

interface Props {
  open: boolean;
  close: () => void;
  editData: EditOptionData | null;
  t: (key: string) => string;
  viewMode?: boolean;
}

const LangTabBar = ({
  active,
  onChange,
  errors,
}: {
  active: LangKey;
  onChange: (lang: LangKey) => void;
  errors?: Record<string, string>;
}) => (
  <div className="flex gap-1 mb-2">
    {LANG_TABS.map(({ key, label, fullLabel }) => {
      const hasError = !!(errors?.[key]);
      return (
        <button
          key={key}
          type="button"
          title={fullLabel}
          onClick={() => onChange(key)}
          className={cn(
            "px-3 py-1 text-xs font-medium rounded-md border transition-colors",
            active === key
              ? "bg-primary text-white border-primary shadow-sm dark:text-white"
              : "bg-background text-muted-foreground border-input hover:border-primary hover:text-primary",
            hasError && active !== key && "border-red-500"
          )}
        >
          {label}
        </button>
      );
    })}
  </div>
);

const PenaltyOptionModal: FC<Props> = ({ open, close, editData, t, viewMode = false }) => {
  const queryClient = useQueryClient();
  const [btnLoading, setBtnLoading] = useState(false);
  const [activeTitleLang, setActiveTitleLang] = useState<LangKey>("en");

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      _id: editData?.optionId || editData?._id || "",
      title: resolveMultiLang(editData?.title),
      amount: editData?.amount != null ? String(editData.amount) : "",
    },
    validateOnBlur: false,
    validate: viewMode ? undefined : createZodValidator(penaltyOptionValidationSchema(t)),
    onSubmit: async (values) => {
      if (viewMode) return;
      setBtnLoading(true);
      const trimmedAmount = String(values.amount ?? "").trim();
      const payload = {
        title: {
          en: values.title.en.trim(),
          hi: values.title.hi.trim(),
          ar: values.title.ar.trim(),
          ur: values.title.ur.trim(),
        },
        amount: trimmedAmount === "" ? null : Number(trimmedAmount),
      };
      if (editData) {
        await editOption({ _id: values._id, ...payload });
      } else {
        await addOption(payload);
      }
    },
  });

  const refreshLists = () => {
    queryClient.invalidateQueries(["penaltyOptionList"]);
    queryClient.invalidateQueries(["penaltyOptionsActive"]);
  };

  const { mutateAsync: addOption } = useMutation(
    async (data: { title: Record<LangKey, string>; amount?: number | null }) =>
      createPenaltyOptionApi(data),
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          handleApiError(data?.error, formik.setFieldError);
        } else {
          toast.success(data?.message || t("penalty_option.success_created"));
          handleClose();
          refreshLists();
        }
        setBtnLoading(false);
      },
      onError: () => setBtnLoading(false),
    }
  );

  const { mutateAsync: editOption } = useMutation(
    async (data: { _id: string; title: Record<LangKey, string>; amount?: number | null }) =>
      updatePenaltyOptionApi(data),
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          handleApiError(data?.error, formik.setFieldError);
        } else {
          toast.success(data?.message || t("penalty_option.success_updated"));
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
    formik.resetForm();
    setActiveTitleLang("en");
    setBtnLoading(false);
  };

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
          <DialogTitle>
            {viewMode
              ? t("penalty_option.view_option")
              : editData
                ? t("penalty_option.edit_option")
                : t("penalty_option.add_option")}
          </DialogTitle>
        </DialogHeader>
        <div className="dialog-body">
          <FormikProvider value={formik}>
            <form onSubmit={(e) => e.preventDefault()} className="flex flex-col">
              <div className="px-6 pt-5 pb-4 space-y-4">
                <div>
                  <label className="block text-sm font-semibold mb-2">
                    {t("penalty_option.option")}
                    {!viewMode && <span className="text-red-500">*</span>}
                    {!viewMode && (
                      <span className="text-xs text-muted-foreground font-normal ml-1">
                        ({t("penalty_option.all_languages_required")})
                      </span>
                    )}
                  </label>
                  <LangTabBar
                    active={activeTitleLang}
                    onChange={setActiveTitleLang}
                    errors={viewMode ? undefined : titleErrors}
                  />
                  {LANG_TABS.map(({ key, fullLabel }) => (
                    <div key={key} className={activeTitleLang === key ? "block" : "hidden"}>
                      <Input
                        type="text"
                        maxLength={150}
                        placeholder={`${t("penalty_option.enter_option")} (${fullLabel})`}
                        value={formik.values.title[key] ?? ""}
                        onChange={(e) => formik.setFieldValue(`title.${key}`, e.target.value, false)}
                        dir={key === "ar" || key === "ur" ? "rtl" : "ltr"}
                        className="w-full rounded-lg h-11"
                        readOnly={viewMode}
                        disabled={viewMode}
                      />
                      {!viewMode && titleErrors?.[key] && (
                        <span className="pt-1 text-red-600 text-sm block">{titleErrors[key]}</span>
                      )}
                    </div>
                  ))}
                </div>
                <div>
                  <label htmlFor="penalty-option-amount" className="block text-sm font-semibold mb-2">
                    {t("penalty_option.amount")}
                  </label>
                  <Input
                    id="penalty-option-amount"
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder={t("penalty_option.enter_amount")}
                    {...formik.getFieldProps("amount")}
                    className="w-full rounded-lg h-11"
                    readOnly={viewMode}
                    disabled={viewMode}
                  />
                  {!viewMode && formik.errors.amount && (
                    <span className="pt-1 text-red-600 text-sm block">{formik.errors.amount as string}</span>
                  )}
                </div>
              </div>
              {!viewMode && (
                <DialogFooter>
                  <Button
                    type="button"
                    disabled={btnLoading}
                    className="w-full h-11 rounded-xl font-semibold"
                    onClick={async () => {
                      const errors = await formik.validateForm();
                      formik.setTouched({
                        title: { en: true, hi: true, ar: true, ur: true },
                        amount: true,
                      } as any);

                      const nextTitleErrors = (errors as any).title as Record<string, string> | undefined;
                      if (nextTitleErrors) {
                        const firstTitleLang = LANG_TABS.find(({ key }) => nextTitleErrors[key]);
                        if (firstTitleLang) setActiveTitleLang(firstTitleLang.key);
                      }

                      if (Object.keys(errors).length > 0) return;
                      formik.handleSubmit();
                    }}
                  >
                    {btnLoading ? (
                      <Loader className="animate-spin w-5 h-5" />
                    ) : editData ? (
                      t("common.update")
                    ) : (
                      t("common.submit")
                    )}
                  </Button>
                </DialogFooter>
              )}
            </form>
          </FormikProvider>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PenaltyOptionModal;
