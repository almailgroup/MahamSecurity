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
  createIncidentTypeApi,
  updateIncidentTypeApi,
} from "@/actions/incidentTypeAction";
import { incidentTypeValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { cn } from "@/lib/utils";
import { LANG_TABS, LangKey, resolveMultiLang } from "@/utils/multiLangUtils";

interface EditTypeData {
  _id?: string;
  typeId?: string;
  title?: any;
}

interface Props {
  open: boolean;
  close: () => void;
  editData: EditTypeData | null;
  t: (key: string) => string;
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

const IncidentTypeModal: FC<Props> = ({ open, close, editData, t }) => {
  const queryClient = useQueryClient();
  const [btnLoading, setBtnLoading] = useState(false);
  const [activeTitleLang, setActiveTitleLang] = useState<LangKey>("en");

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      _id: editData?.typeId || editData?._id || "",
      title: resolveMultiLang(editData?.title),
    },
    validateOnBlur: false,
    validate: createZodValidator(incidentTypeValidationSchema(t)),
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
      if (editData) {
        await editType({ _id: values._id, ...payload });
      } else {
        await addType(payload);
      }
    },
  });

  const refreshLists = () => {
    queryClient.invalidateQueries(["incidentTypeList"]);
    queryClient.invalidateQueries(["incidentTypesActive"]);
  };

  const { mutateAsync: addType } = useMutation(
    async (data: { title: Record<LangKey, string> }) => createIncidentTypeApi(data),
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          handleApiError(data?.error, formik.setFieldError);
        } else {
          toast.success(data?.message || t("incident_type.success_created"));
          handleClose();
          refreshLists();
        }
        setBtnLoading(false);
      },
      onError: () => setBtnLoading(false),
    }
  );

  const { mutateAsync: editType } = useMutation(
    async (data: { _id: string; title: Record<LangKey, string> }) => updateIncidentTypeApi(data),
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          handleApiError(data?.error, formik.setFieldError);
        } else {
          toast.success(data?.message || t("incident_type.success_updated"));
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
            {editData ? t("incident_type.edit_type") : t("incident_type.add_type")}
          </DialogTitle>
        </DialogHeader>
        <div className="dialog-body">
          <FormikProvider value={formik}>
            <form onSubmit={(e) => e.preventDefault()} className="flex flex-col">
              <div className="px-6 pt-5 pb-4 space-y-4">
                <div>
                  <label className="block text-sm font-semibold mb-2">
                    {t("incident_type.type")}
                    <span className="text-red-500">*</span>
                    <span className="text-xs text-muted-foreground font-normal ml-1">
                      ({t("incident_type.all_languages_required")})
                    </span>
                  </label>
                  <LangTabBar
                    active={activeTitleLang}
                    onChange={setActiveTitleLang}
                    errors={titleErrors}
                  />
                  {LANG_TABS.map(({ key, fullLabel }) => (
                    <div key={key} className={activeTitleLang === key ? "block" : "hidden"}>
                      <Input
                        type="text"
                        maxLength={50}
                        placeholder={`${t("incident_type.enter_type")} (${fullLabel})`}
                        value={formik.values.title[key] ?? ""}
                        onChange={(e) => formik.setFieldValue(`title.${key}`, e.target.value, false)}
                        dir={key === "ar" || key === "ur" ? "rtl" : "ltr"}
                        className="w-full rounded-lg h-11"
                      />
                      {titleErrors?.[key] && (
                        <span className="pt-1 text-red-600 text-sm block">{titleErrors[key]}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  disabled={btnLoading}
                  className="w-full h-11 rounded-xl font-semibold"
                  onClick={async () => {
                    const errors = await formik.validateForm();
                    formik.setTouched({
                      title: { en: true, hi: true, ar: true, ur: true },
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
            </form>
          </FormikProvider>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default IncidentTypeModal;
