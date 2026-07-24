"use client";

import { FC, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "react-query";
import { useFormik, FormikProvider, ErrorMessage, getIn } from "formik";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ModalMultiSelect } from "@/components/ui/modal-multi-select";
import { languages } from "@/i18n/settings";
import { cn } from "@/lib/utils";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { useAuthStore } from "@/hooks/useAuthStore";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import {
  getSendEmailRoles,
  getSendEmailSites,
  sendEmailApi,
} from "@/actions/sendEmailAction";
import { sendEmailValidationSchema } from "@/validation/validations";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import DOMPurify from "dompurify";

interface Props {
  open: boolean;
  close: () => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  onSuccess: () => void;
}

type LocalizedContent = { subject: string; description: string };
type AttachmentItem = {
  file?: File;
  fileName: string;
  mimeType?: string;
  size?: number;
  path?: string;
};

const emptyContents = (): Record<string, LocalizedContent> =>
  Object.fromEntries(languages.map((lang) => [lang, { subject: "", description: "" }]));

const langHasFieldError = (errors: any, lang: string) =>
  Boolean(
    getIn(errors, `contents.${lang}.subject`) || getIn(errors, `contents.${lang}.description`)
  );

const toPlainText = (html?: string) =>
  DOMPurify.sanitize(html || "", { ALLOWED_TAGS: [] })
    .replace(/\u00a0/g, " ")
    .trim();

const isRtlLang = (lang: string) => lang === "ar" || lang === "ur";

const ACCEPTED =
  ".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const SendEmailModal: FC<Props> = ({ open, close, t, onSuccess }) => {
  const [btnLoading, setBtnLoading] = useState(false);
  const [activeLang, setActiveLang] = useState("en");
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  useHeadlessDialogEscapeClose(open, close);
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const userType = Number(adminData?.userType);

  const { data: rolesData, isFetching: rolesLoading } = useQuery(
    ["send-email-roles", open],
    async () => {
      const response = await getSendEmailRoles();
      if (response?.status == 2) {
        handleApiError(response);
        return [];
      }
      const rows = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response)
          ? response
          : [];
      return rows
        .map((role: any) => ({
          _id: String(role?._id || role?.roleCode || ""),
          roleName: String(role?.roleName || role?.defaultName || role?.name || "").trim(),
        }))
        .filter((role: { _id: string; roleName: string }) => role._id && role.roleName);
    },
    { enabled: open, refetchOnWindowFocus: false, retry: 1 }
  );

  const { data: sitesData, isFetching: sitesLoading } = useQuery(
    ["send-email-sites", open, userType],
    async () => {
      const response = await getSendEmailSites();
      if (response?.status == 2) {
        handleApiError(response);
        return [];
      }
      const rows = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response)
          ? response
          : [];
      return rows
        .map((site: any) => ({
          _id: String(site?._id || site?.id || ""),
          name: String(site?.name || site?.email || "").trim(),
        }))
        .filter((site: { _id: string; name: string }) => site._id && site.name);
    },
    { enabled: open, refetchOnWindowFocus: false, retry: 1 }
  );

  const roleOptions = useMemo(
    () =>
      (rolesData || []).map((role: { _id: string; roleName: string }) => ({
        _id: role._id,
        title: role.roleName,
      })),
    [rolesData]
  );

  const siteOptions = useMemo(
    () =>
      (sitesData || []).map((site: { _id: string; name: string }) => ({
        _id: site._id,
        title: site.name,
      })),
    [sitesData]
  );

  const { mutateAsync: sendMutation } = useMutation(
    async (values: {
      contents: Record<string, LocalizedContent>;
      targetType: "company" | "site";
      roleIds: string[];
      siteIds: string[];
      attachments: { path: string; fileName: string; mimeType?: string; size?: number }[];
    }) => sendEmailApi(values),
    {
      onSuccess: (res: any) => {
        setBtnLoading(false);
        if (res?.status == 2) {
          handleApiError(res);
          return;
        }
        toast.success(res?.message || t("send_email.sent_successfully"));
        onSuccess();
        close();
      },
      onError: (error: any) => {
        setBtnLoading(false);
        const errorMessage = error?.data?.data?.message || error?.message;
        toast.error(errorMessage || t("send_email.something_went_wrong"));
      },
    }
  );

  const formik = useFormik({
    initialValues: {
      contents: emptyContents(),
      targetType: "company" as "company" | "site",
      roleIds: [] as string[],
      siteIds: [] as string[],
      attachments: [] as AttachmentItem[],
    },
    enableReinitialize: true,
    validateOnBlur: true,
    validateOnChange: true,
    validate: createZodValidator(sendEmailValidationSchema(t)),
    onSubmit: async (values) => {
      setBtnLoading(true);
      try {
        let uploadedAttachments: {
          path: string;
          fileName: string;
          mimeType?: string;
          size?: number;
        }[] = [];

        const filesToUpload = values.attachments
          .map((a) => a.file)
          .filter((f): f is File => f instanceof File);

        if (filesToUpload.length > 0) {
          const uploadedFiles = await uploadS3File(filesToUpload, "document");
          uploadedAttachments = uploadedFiles.map((uploaded: any, index: number) => ({
            path: uploaded.path,
            fileName: filesToUpload[index].name,
            mimeType: filesToUpload[index].type,
            size: filesToUpload[index].size,
          }));
        }

        const contents = Object.fromEntries(
          languages.map((lang) => [
            lang,
            {
              subject: (values.contents[lang]?.subject || "").trim(),
              description: (values.contents[lang]?.description || "").trim(),
            },
          ])
        ) as Record<string, LocalizedContent>;

        await sendMutation({
          contents,
          targetType: values.targetType,
          roleIds: values.targetType === "company" ? values.roleIds : [],
          siteIds: values.targetType === "site" ? values.siteIds : [],
          attachments: uploadedAttachments,
        });
      } catch (uploadError: any) {
        setBtnLoading(false);
        toast.error(uploadError?.message || t("common.failed_to_upload"));
      }
    },
  });

  const invalidLangs = useMemo(
    () => languages.filter((lang) => langHasFieldError(formik.errors, lang)),
    [formik.errors]
  );

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setHasAttemptedSubmit(true);

    const contentTouched = Object.fromEntries(
      languages.map((lang) => [lang, { subject: true, description: true }])
    );
    formik.setTouched(
      {
        contents: contentTouched,
        targetType: true,
        roleIds: formik.values.targetType === "company",
        siteIds: formik.values.targetType === "site",
      },
      false
    );

    const errors = { ...((await formik.validateForm()) as Record<string, any>) };
    // Keep only the target-specific audience error (avoid stale site/role cross-errors)
    if (formik.values.targetType === "company") {
      delete errors.siteIds;
    } else {
      delete errors.roleIds;
    }
    formik.setErrors(errors);

    const firstInvalidLang = languages.find((lang) => langHasFieldError(errors, lang));
    if (firstInvalidLang) {
      setActiveLang(firstInvalidLang);
    }

    if (Object.keys(errors).length > 0) {
      setBtnLoading(false);
      return;
    }

    await formik.submitForm();
  };

  const showFieldError = (lang: string, field: "subject" | "description") => {
    const error = getIn(formik.errors, `contents.${lang}.${field}`);
    if (!error) return null;
    const touched = getIn(formik.touched, `contents.${lang}.${field}`);
    if (!touched && !hasAttemptedSubmit) return null;
    return <p className="text-red-600 text-sm mt-1">{error}</p>;
  };

  const onPickFiles = (fileList: FileList | null) => {
    if (!fileList?.length) return;
    const next = [...formik.values.attachments];
    Array.from(fileList).forEach((file) => {
      next.push({
        file,
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
      });
    });
    formik.setFieldValue("attachments", next, true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>{t("send_email.send_email")}</DialogTitle>
        </DialogHeader>

        <div className="dialog-body overflow-y-auto flex-1 min-h-0">
          <FormikProvider value={formik}>
            <form onSubmit={handleFormSubmit} className="flex flex-col">
              <div className="px-6 pt-5 pb-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    {t("send_email.content_by_language")}
                    <span className="text-red-600">*</span>
                  </label>
                  <p className="text-xs text-muted-foreground mb-2">
                    {t("send_email.content_by_language_hint")}
                  </p>
                  <Tabs value={activeLang} onValueChange={setActiveLang}>
                    <TabsList className="flex flex-wrap h-auto w-full justify-start gap-1">
                      {languages.map((lang) => {
                        const filled =
                          Boolean(formik.values.contents[lang]?.subject?.trim()) &&
                          Boolean(toPlainText(formik.values.contents[lang]?.description));
                        const hasError =
                          hasAttemptedSubmit && langHasFieldError(formik.errors, lang);
                        return (
                          <TabsTrigger
                            key={lang}
                            value={lang}
                            className={cn(
                              "relative",
                              hasError && "text-red-500 data-[state=active]:bg-red-600/80"
                            )}
                          >
                            {lang.toUpperCase()} *
                            {hasError ? (
                              <span className="ms-1 inline-block h-1.5 w-1.5 rounded-full bg-red-500" />
                            ) : filled ? (
                              <span className="ms-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            ) : null}
                          </TabsTrigger>
                        );
                      })}
                    </TabsList>

                    {hasAttemptedSubmit && invalidLangs.length > 0 ? (
                      <p className="text-red-600 text-sm mt-2">
                        {t("send_email.missing_languages_content", {
                          languages: invalidLangs.map((l) => l.toUpperCase()).join(", "),
                        })}
                      </p>
                    ) : null}

                    {languages.map((lang) => (
                      <TabsContent key={lang} value={lang} className="mt-3 space-y-3">
                        <div>
                          <label className="block text-sm font-medium mb-1">
                            {t("send_email.subject")}
                            <span className="text-red-600">*</span>
                          </label>
                          <Input
                            className="input-class h-10 text-md"
                            value={formik.values.contents[lang]?.subject || ""}
                            onChange={(e) =>
                              formik.setFieldValue(`contents.${lang}.subject`, e.target.value, true)
                            }
                            onBlur={() =>
                              formik.setFieldTouched(`contents.${lang}.subject`, true, true)
                            }
                            name={`contents.${lang}.subject`}
                            placeholder={t("send_email.enter_subject")}
                          />
                          {showFieldError(lang, "subject")}
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-1">
                            {t("send_email.description")}
                            <span className="text-red-600">*</span>
                          </label>
                          <div
                            dir={isRtlLang(lang) ? "rtl" : "ltr"}
                            className="rounded-md border border-input focus-within:outline-none focus-within:ring-1 focus-within:ring-input bg-transparent overflow-hidden [&_.ql-toolbar]:border-none [&_.ql-toolbar]:border-b [&_.ql-toolbar]:border-input [&_.ql-toolbar]:bg-transparent [&_.ql-container]:border-none [&_.ql-container]:bg-transparent"
                          >
                            <ReactQuill
                              theme="snow"
                              value={formik.values.contents[lang]?.description || ""}
                              onChange={(value) => {
                                formik.setFieldValue(
                                  `contents.${lang}.description`,
                                  value,
                                  true
                                );
                                formik.setFieldTouched(
                                  `contents.${lang}.description`,
                                  true,
                                  false
                                );
                              }}
                              placeholder={t("send_email.enter_description")}
                              className={cn(
                                "[&_.ql-editor]:min-h-[160px]",
                                isRtlLang(lang) && "[&_.ql-editor]:text-right"
                              )}
                            />
                          </div>
                          {showFieldError(lang, "description")}
                        </div>
                      </TabsContent>
                    ))}
                  </Tabs>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    {t("send_email.attachments")}
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={ACCEPTED}
                    className="hidden"
                    onChange={(e) => onPickFiles(e.target.files)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {t("send_email.add_attachments")}
                  </Button>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t("send_email.attachments_hint")}
                  </p>
                  {formik.values.attachments.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {formik.values.attachments.map((att, idx) => (
                        <li
                          key={`${att.fileName}-${idx}`}
                          className="flex items-center justify-between gap-2 text-sm border border-border rounded-md px-2 py-1.5"
                        >
                          <span className="truncate">{att.fileName}</span>
                          <button
                            type="button"
                            className="shrink-0 text-muted-foreground hover:text-foreground"
                            onClick={() => {
                              const next = formik.values.attachments.filter((_, i) => i !== idx);
                              formik.setFieldValue("attachments", next, true);
                            }}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    {t("send_email.send_to")}
                    <span className="text-red-600">*</span>
                  </label>
                  <Select
                    value={formik.values.targetType}
                    onValueChange={(value) => {
                      formik.setFieldValue("targetType", value);
                      formik.setFieldValue("roleIds", []);
                      formik.setFieldValue("siteIds", []);
                      formik.setFieldError("roleIds", undefined as any);
                      formik.setFieldError("siteIds", undefined as any);
                    }}
                  >
                    <SelectTrigger className="input-class h-10 text-md">
                      <SelectValue placeholder={t("send_email.select_send_to")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="company">{t("send_email.company")}</SelectItem>
                      <SelectItem value="site">{t("send_email.site")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <ErrorMessage
                    name="targetType"
                    component="p"
                    className="text-red-600 text-sm mt-1"
                  />
                </div>

                {formik.values.targetType === "company" ? (
                  <div key="send-email-company-targets">
                    <label className="block text-sm font-medium mb-1">
                      {t("send_email.roles")}
                      <span className="text-red-600">*</span>
                    </label>
                    <ModalMultiSelect
                      options={roleOptions}
                      value={formik.values.roleIds}
                      onChange={(value) => {
                        formik.setFieldValue("roleIds", value, true);
                        formik.setFieldError("siteIds", undefined as any);
                      }}
                      placeholder={
                        rolesLoading
                          ? t("common.loading") || "Loading..."
                          : t("send_email.select_roles")
                      }
                      disabled={rolesLoading}
                      showSelectAll
                      selectAllLabel={
                        t("common.select_all") === "common.select_all"
                          ? "Select All"
                          : t("common.select_all")
                      }
                      deselectAllLabel={
                        t("common.deselect_all") === "common.deselect_all"
                          ? "Deselect All"
                          : t("common.deselect_all")
                      }
                    />
                    {!rolesLoading && roleOptions.length === 0 && (
                      <p className="text-sm text-muted-foreground mt-1">
                        {t("send_email.no_roles_found")}
                      </p>
                    )}
                    {typeof formik.errors.roleIds === "string" &&
                    (hasAttemptedSubmit || formik.touched.roleIds) ? (
                      <p className="text-red-600 text-sm mt-1">{formik.errors.roleIds}</p>
                    ) : null}
                  </div>
                ) : (
                  <div key="send-email-site-targets">
                    <label className="block text-sm font-medium mb-1">
                      {t("send_email.sites")}
                      <span className="text-red-600">*</span>
                    </label>
                    <ModalMultiSelect
                      options={siteOptions}
                      value={formik.values.siteIds}
                      onChange={(value) => {
                        formik.setFieldValue("siteIds", value, true);
                        formik.setFieldError("roleIds", undefined as any);
                      }}
                      placeholder={
                        sitesLoading
                          ? t("common.loading") || "Loading..."
                          : t("send_email.select_sites")
                      }
                      disabled={sitesLoading}
                      showSelectAll
                      selectAllLabel={
                        t("common.select_all") === "common.select_all"
                          ? "Select All"
                          : t("common.select_all")
                      }
                      deselectAllLabel={
                        t("common.deselect_all") === "common.deselect_all"
                          ? "Deselect All"
                          : t("common.deselect_all")
                      }
                    />
                    {!sitesLoading && siteOptions.length === 0 && (
                      <p className="text-sm text-muted-foreground mt-1">
                        {t("send_email.no_sites_found")}
                      </p>
                    )}
                    {typeof formik.errors.siteIds === "string" &&
                    (hasAttemptedSubmit || formik.touched.siteIds) ? (
                      <p className="text-red-600 text-sm mt-1">{formik.errors.siteIds}</p>
                    ) : null}
                  </div>
                )}

                <div className="border-border pt-4 flex justify-end gap-2">
                  <Button type="submit" disabled={btnLoading}>
                    {btnLoading ? (
                      <Loader className="w-4 h-4 animate-spin" />
                    ) : (
                      t("send_email.send")
                    )}
                  </Button>
                </div>
              </div>
            </form>
          </FormikProvider>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SendEmailModal;
