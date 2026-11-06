"use client";

import { FC, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "react-query";
import { useFormik, FormikProvider, ErrorMessage, getIn } from "formik";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ModalMultiSelect } from "@/components/ui/modal-multi-select";
import { Checkbox } from "@/components/ui/checkbox";
import { languages } from "@/i18n/settings";
import { cn } from "@/lib/utils";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import {
  getSendNotificationRoles,
  sendNotificationApi,
} from "@/actions/sendNotificationAction";
import { sitesList } from "@/actions/siteAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import { getGuardList } from "@/actions/authAction";
import { sendNotificationValidationSchema } from "@/validation/validations";

interface Props {
  open: boolean;
  close: () => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  onSuccess: () => void;
}

type LocalizedContent = { title: string; description: string };
type LangKey = "en" | "hi" | "ar" | "ur";
type TargetType = "company" | "site_management" | "site_supervisor" | "guard";

const SOURCE_TYPES: { label: string; value: TargetType }[] = [
  { label: "Company", value: "company" },
  { label: "Site Management", value: "site_management" },
  { label: "Site Supervisor", value: "site_supervisor" },
  { label: "Employee", value: "guard" },
];

const isSiteTargetType = (targetType: string) =>
  targetType === "site_management" || targetType === "site_supervisor";

const LANG_TABS: { key: LangKey; label: string; fullLabel: string }[] = [
  { key: "en", label: "EN", fullLabel: "English" },
  { key: "hi", label: "HI", fullLabel: "Hindi" },
  { key: "ar", label: "AR", fullLabel: "Arabic" },
  { key: "ur", label: "UR", fullLabel: "Urdu" },
];

const emptyContents = (): Record<string, LocalizedContent> =>
  Object.fromEntries(languages.map((lang) => [lang, { title: "", description: "" }]));

const LangTabBar = ({
  active,
  onChange,
  errors,
}: {
  active: LangKey;
  onChange: (lang: LangKey) => void;
  errors?: Record<string, string | undefined>;
}) => (
  <div className="flex gap-1 mb-2">
    {LANG_TABS.map(({ key, label, fullLabel }) => {
      const hasError = Boolean(errors?.[key]);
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
          {hasError && <span className="ml-0.5 text-red-500">*</span>}
        </button>
      );
    })}
  </div>
);

const SendNotificationModal: FC<Props> = ({ open, close, t, onSuccess }) => {
  const [btnLoading, setBtnLoading] = useState(false);
  const [activeLang, setActiveLang] = useState<LangKey>("en");
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  useHeadlessDialogEscapeClose(open, close);
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const userType = Number(adminData?.userType);
  const isAdmin = [UserType.ADMIN, UserType.SUB_ADMIN].includes(userType as any);
  const isCompanyActor = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType as any);

  useEffect(() => {
    if (!open) {
      setActiveLang("en");
      setHasAttemptedSubmit(false);
      setBtnLoading(false);
    }
  }, [open]);

  const { data: rolesData, isFetching: rolesLoading } = useQuery(
    ["send-notification-roles", open],
    async () => {
      const response = await getSendNotificationRoles();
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
    ["send-notification-sites", open, isCompanyActor],
    async () => {
      const response = await sitesList({ isActive: "1", isPermission: true });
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
          name: String(site?.name || "").trim(),
          email: String(site?.email || "").trim(),
        }))
        .filter((site: { _id: string }) => site._id);
    },
    { enabled: open && isCompanyActor, refetchOnWindowFocus: false, retry: 1 }
  );

  const { data: siteSupervisorsData, isFetching: siteSupervisorsLoading } = useQuery(
    ["send-notification-site-supervisors", open, isCompanyActor],
    async () => {
      const response = await siteSupervisorList({ isActive: "1", limit: 1000, isPermission: true });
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
        .map((supervisor: any) => ({
          _id: String(supervisor?._id || supervisor?.id || ""),
          name: String(supervisor?.name || "").trim(),
          email: String(supervisor?.email || "").trim(),
        }))
        .filter((supervisor: { _id: string }) => supervisor._id);
    },
    { enabled: open && isCompanyActor, refetchOnWindowFocus: false, retry: 1 }
  );

  const { data: guardsData, isFetching: guardsLoading } = useQuery(
    ["send-notification-guards", open, isCompanyActor],
    async () => {
      const response = await getGuardList({ isActive: "1", isPermission: true });
      if ((response as any)?.status == 2) {
        handleApiError(response);
        return [];
      }
      const rows = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response)
          ? response
          : [];
      return rows
        .map((guard: any) => ({
          _id: String(guard?._id || guard?.id || ""),
          name: String(guard?.name || "").trim(),
          email: String(guard?.email || "").trim(),
        }))
        .filter((guard: { _id: string }) => guard._id);
    },
    { enabled: open && isCompanyActor, refetchOnWindowFocus: false, retry: 1 }
  );

  const roleOptions = useMemo(
    () =>
      (rolesData || []).map((role: { _id: string; roleName: string }) => ({
        _id: role._id,
        title: role.roleName,
      })),
    [rolesData]
  );

  const formatNameWithEmail = (name?: string, email?: string, fallback = "") => {
    const displayName = (name || "").trim();
    const displayEmail = (email || "").trim();
    if (displayName && displayEmail) return `${displayName} (${displayEmail})`;
    return displayName || displayEmail || fallback;
  };

  const siteManagementOptions = useMemo(
    () =>
      (sitesData || []).map((site: { _id: string; name: string; email: string }) => ({
        _id: site._id,
        title: formatNameWithEmail(site.name, site.email, site._id),
      })),
    [sitesData]
  );

  const siteSupervisorOptions = useMemo(
    () =>
      (siteSupervisorsData || []).map(
        (supervisor: { _id: string; name: string; email: string }) => ({
          _id: supervisor._id,
          title: formatNameWithEmail(supervisor.name, supervisor.email, supervisor._id),
        })
      ),
    [siteSupervisorsData]
  );

  const guardOptions = useMemo(
    () =>
      (guardsData || []).map((guard: { _id: string; name: string; email: string }) => ({
        _id: guard._id,
        title: guard.email || guard.name || guard._id,
      })),
    [guardsData]
  );

  const { mutateAsync: sendMutation } = useMutation(
    async (values: {
      contents: Record<string, LocalizedContent>;
      targetType: TargetType;
      targetOwner?: boolean;
      roleIds: string[];
      siteIds: string[];
      guardIds: string[];
    }) => sendNotificationApi(values),
    {
      onSuccess: (res: any) => {
        setBtnLoading(false);
        if (res?.status == 2) {
          handleApiError(res);
          return;
        }
        toast.success(res?.message || t("send_notification.sent_successfully"));
        onSuccess();
        close();
      },
      onError: (error: any) => {
        setBtnLoading(false);
        const errorMessage = error?.data?.data?.message || error?.message;
        toast.error(errorMessage || t("send_notification.something_went_wrong"));
      },
    }
  );

  const formik = useFormik({
    initialValues: {
      contents: emptyContents(),
      targetType: "company" as TargetType,
      targetOwner: false,
      roleIds: [] as string[],
      siteIds: [] as string[],
      guardIds: [] as string[],
    },
    enableReinitialize: true,
    validateOnBlur: true,
    validateOnChange: true,
    validate: createZodValidator(
      sendNotificationValidationSchema(t, { isAdmin, isCompanyActor })
    ),
    onSubmit: async (values) => {
      setBtnLoading(true);
      const contents = Object.fromEntries(
        languages.map((lang) => [
          lang,
          {
            title: (values.contents[lang]?.title || "").trim(),
            description: (values.contents[lang]?.description || "").trim(),
          },
        ])
      ) as Record<string, LocalizedContent>;

      await sendMutation({
        contents,
        targetType: values.targetType,
        targetOwner: values.targetType === "company" && isAdmin ? values.targetOwner : false,
        roleIds: values.targetType === "company" ? values.roleIds : [],
        siteIds: isSiteTargetType(values.targetType) && isCompanyActor ? values.siteIds : [],
        guardIds: values.targetType === "guard" && isCompanyActor ? values.guardIds : [],
      });
    },
  });

  const contentLangErrors = useMemo(() => {
    const map: Record<string, string | undefined> = {};
    for (const lang of languages) {
      const titleErr = getIn(formik.errors, `contents.${lang}.title`);
      const descErr = getIn(formik.errors, `contents.${lang}.description`);
      const titleTouched =
        hasAttemptedSubmit || getIn(formik.touched, `contents.${lang}.title`);
      const descTouched =
        hasAttemptedSubmit || getIn(formik.touched, `contents.${lang}.description`);
      if ((titleErr && titleTouched) || (descErr && descTouched)) {
        map[lang] = String(titleErr || descErr);
      }
    }
    return map;
  }, [formik.errors, formik.touched, hasAttemptedSubmit]);

  const handleFormSubmit = async () => {
    setHasAttemptedSubmit(true);

    const contentTouched = Object.fromEntries(
      languages.map((lang) => [lang, { title: true, description: true }])
    );
    formik.setTouched(
      {
        contents: contentTouched,
        targetType: true,
        targetOwner: formik.values.targetType === "company" && isAdmin,
        roleIds: formik.values.targetType === "company",
        siteIds: isSiteTargetType(formik.values.targetType) && isCompanyActor,
        guardIds: formik.values.targetType === "guard" && isCompanyActor,
      },
      false
    );

    const errors = { ...((await formik.validateForm()) as Record<string, any>) };
    if (formik.values.targetType === "company") {
      delete errors.siteIds;
      delete errors.guardIds;
    } else if (isSiteTargetType(formik.values.targetType)) {
      delete errors.roleIds;
      delete errors.targetOwner;
      delete errors.guardIds;
      if (!isCompanyActor) delete errors.siteIds;
    } else {
      delete errors.roleIds;
      delete errors.targetOwner;
      delete errors.siteIds;
      if (!isCompanyActor) delete errors.guardIds;
    }
    formik.setErrors(errors);

    // Stay on current language if it already has errors; only switch when needed
    const activeHasContentError =
      Boolean(getIn(errors, `contents.${activeLang}.title`)) ||
      Boolean(getIn(errors, `contents.${activeLang}.description`));

    if (!activeHasContentError) {
      const firstErrorLang = LANG_TABS.find(
        ({ key }) =>
          getIn(errors, `contents.${key}.title`) ||
          getIn(errors, `contents.${key}.description`)
      );
      if (firstErrorLang) setActiveLang(firstErrorLang.key);
    }

    if (Object.keys(errors).length > 0) {
      setBtnLoading(false);
      return;
    }

    await formik.submitForm();
  };

  const showFieldError = (lang: string, field: "title" | "description") => {
    const error = getIn(formik.errors, `contents.${lang}.${field}`);
    if (!error) return null;
    const touched = getIn(formik.touched, `contents.${lang}.${field}`);
    if (!touched && !hasAttemptedSubmit) return null;
    return <p className="text-red-600 text-sm mt-1">{error}</p>;
  };

  const isCompany = formik.values.targetType === "company";
  const isSiteManagement = formik.values.targetType === "site_management";
  const isSiteSupervisor = formik.values.targetType === "site_supervisor";
  const isSiteTarget = isSiteManagement || isSiteSupervisor;
  const isGuard = formik.values.targetType === "guard";
  const siteTargetOptions = isSiteSupervisor ? siteSupervisorOptions : siteManagementOptions;
  const siteTargetLoading = isSiteSupervisor ? siteSupervisorsLoading : sitesLoading;
  const siteTargetLabel = isSiteSupervisor
    ? t("send_notification.select_site_supervisors") ||
      t("announcement.target_site_supervisor") ||
      "Select Site Supervisor"
    : t("send_notification.select_sites") ||
      t("announcement.target_site_management") ||
      "Select Site Management";
  const siteTargetEmptyLabel = isSiteSupervisor
    ? t("send_notification.no_site_supervisors_found") || "No site supervisors found."
    : t("send_notification.no_sites_found") || "No site management found.";

  const selectAllLabel =
    t("common.select_all") === "common.select_all" ? "Select All" : t("common.select_all");
  const deselectAllLabel =
    t("common.deselect_all") === "common.deselect_all" ? "Deselect All" : t("common.deselect_all");

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent className="sm:max-w-[500px] max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0">
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-border flex-shrink-0">
          <DialogTitle>{t("send_notification.send_notification")}</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col min-h-0">
          <FormikProvider value={formik}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleFormSubmit();
              }}
              className="flex flex-col flex-1 overflow-hidden min-h-0"
            >
              <div className="px-6 pt-5 pb-4 space-y-4 overflow-y-auto flex-1 custom-scrollbar">
                {/* Visible To */}
                <div>
                  <label className="block text-sm font-medium mb-2">
                    {t("announcement.source")} <span className="text-red-600">*</span>
                  </label>
                  <Select
                    value={formik.values.targetType}
                    onValueChange={(value) => {
                      formik.setFieldValue("targetType", value, false);
                      formik.setFieldValue("roleIds", [], false);
                      formik.setFieldValue("siteIds", [], false);
                      formik.setFieldValue("guardIds", [], false);
                      formik.setFieldValue("targetOwner", false, false);
                      formik.setErrors({});
                    }}
                  >
                    <SelectTrigger className="input-class h-10 text-md">
                      <SelectValue placeholder={t("announcement.select_source")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {SOURCE_TYPES.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {t(`announcement.target_${opt.value}`) || opt.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <ErrorMessage name="targetType" component="p" className="text-red-600 text-sm mt-1" />
                </div>

                {/* Company target audience */}
                {isCompany ? (
                  <div key="send-notification-company-targets" className="space-y-4">
                    {isAdmin && (
                      <>
                        <div className="flex items-center gap-2">
                          <Checkbox
                            id="send-notification-target-owner"
                            checked={formik.values.targetOwner}
                            onCheckedChange={(checked) => {
                              formik.setFieldValue("targetOwner", checked === true, false);
                              formik.setErrors({});
                            }}
                          />
                          <label
                            htmlFor="send-notification-target-owner"
                            className="text-sm font-medium cursor-pointer"
                          >
                            {t("announcement.send_to_company_owner")}
                          </label>
                        </div>
                        {typeof formik.errors.targetOwner === "string" &&
                        (hasAttemptedSubmit || formik.touched.targetOwner) ? (
                          <p className="text-red-600 text-sm">{formik.errors.targetOwner}</p>
                        ) : null}
                      </>
                    )}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        {t("announcement.select_company_roles")}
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
                            : t("announcement.select_company_roles")
                        }
                        disabled={rolesLoading}
                        showSelectAll
                        selectAllLabel={selectAllLabel}
                        deselectAllLabel={deselectAllLabel}
                      />
                      {!rolesLoading && roleOptions.length === 0 && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {t("send_notification.no_roles_found") || "No roles found."}
                        </p>
                      )}
                      {typeof formik.errors.roleIds === "string" &&
                      (hasAttemptedSubmit || formik.touched.roleIds) ? (
                        <p className="text-red-600 text-sm mt-1">{formik.errors.roleIds}</p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {/* Site Management / Site Supervisor — company / member only */}
                {isSiteTarget && isCompanyActor ? (
                  <div key={`send-notification-site-targets-${formik.values.targetType}`}>
                    <label className="block text-sm font-medium mb-2">
                      {siteTargetLabel}
                      <span className="text-red-600">*</span>
                    </label>
                    <ModalMultiSelect
                      options={siteTargetOptions}
                      value={formik.values.siteIds}
                      onChange={(value) => formik.setFieldValue("siteIds", value, true)}
                      placeholder={
                        siteTargetLoading
                          ? t("common.loading") || "Loading..."
                          : siteTargetLabel
                      }
                      disabled={siteTargetLoading}
                      showSelectAll
                      selectAllLabel={selectAllLabel}
                      deselectAllLabel={deselectAllLabel}
                    />
                    {!siteTargetLoading && siteTargetOptions.length === 0 && (
                      <p className="text-sm text-muted-foreground mt-1">{siteTargetEmptyLabel}</p>
                    )}
                    {typeof formik.errors.siteIds === "string" &&
                    (hasAttemptedSubmit || formik.touched.siteIds) ? (
                      <p className="text-red-600 text-sm mt-1">{formik.errors.siteIds}</p>
                    ) : null}
                  </div>
                ) : null}

                {/* Employee emails — company / supervisor only */}
                {isGuard && isCompanyActor ? (
                  <div key="send-notification-guard-targets">
                    <label className="block text-sm font-medium mb-2">
                      {t("send_notification.select_employees")}
                      <span className="text-red-600">*</span>
                    </label>
                    <ModalMultiSelect
                      options={guardOptions}
                      value={formik.values.guardIds}
                      onChange={(value) => formik.setFieldValue("guardIds", value, true)}
                      placeholder={
                        guardsLoading
                          ? t("common.loading") || "Loading..."
                          : t("send_notification.select_employees")
                      }
                      disabled={guardsLoading}
                      showSelectAll
                      selectAllLabel={selectAllLabel}
                      deselectAllLabel={deselectAllLabel}
                    />
                    {!guardsLoading && guardOptions.length === 0 && (
                      <p className="text-sm text-muted-foreground mt-1">
                        {t("send_notification.no_employees_found")}
                      </p>
                    )}
                    {typeof formik.errors.guardIds === "string" &&
                    (hasAttemptedSubmit || formik.touched.guardIds) ? (
                      <p className="text-red-600 text-sm mt-1">{formik.errors.guardIds}</p>
                    ) : null}
                  </div>
                ) : null}

                {/* Content by language — tabs shown once */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      {t("send_notification.content_by_language") || "Content by language"}
                      <span className="text-red-600">*</span>
                    </label>
                    <p className="text-xs text-muted-foreground mb-2">
                      {t("send_notification.content_by_language_hint") ||
                        t("announcement.all_languages_required") ||
                        "All languages required"}
                    </p>
                    <LangTabBar
                      active={activeLang}
                      onChange={setActiveLang}
                      errors={contentLangErrors}
                    />
                  </div>

                  {LANG_TABS.map(({ key, fullLabel }) => (
                    <div
                      key={key}
                      className={cn("space-y-4", activeLang === key ? "block" : "hidden")}
                    >
                      <div>
                        <label className="block text-sm font-medium mb-2">
                          {t("send_notification.title")} <span className="text-red-600">*</span>
                        </label>
                        <Input
                          className="input-class h-10 text-md"
                          maxLength={100}
                          value={formik.values.contents[key]?.title || ""}
                          onChange={(e) =>
                            formik.setFieldValue(`contents.${key}.title`, e.target.value, true)
                          }
                          onBlur={() => formik.setFieldTouched(`contents.${key}.title`, true, true)}
                          name={`contents.${key}.title`}
                          placeholder={`${t("send_notification.enter_title")} (${fullLabel})`}
                          dir={key === "ar" || key === "ur" ? "rtl" : "ltr"}
                        />
                        {showFieldError(key, "title")}
                      </div>

                      <div>
                        <label className="block text-sm font-medium mb-2">
                          {t("send_notification.description")} <span className="text-red-600">*</span>
                        </label>
                        <Textarea
                          className="input-class min-h-[120px] text-md"
                          value={formik.values.contents[key]?.description || ""}
                          onChange={(e) =>
                            formik.setFieldValue(
                              `contents.${key}.description`,
                              e.target.value,
                              true
                            )
                          }
                          onBlur={() =>
                            formik.setFieldTouched(`contents.${key}.description`, true, true)
                          }
                          name={`contents.${key}.description`}
                          placeholder={`${t("send_notification.enter_description")} (${fullLabel})`}
                          dir={key === "ar" || key === "ur" ? "rtl" : "ltr"}
                        />
                        {showFieldError(key, "description")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="shrink-0 border-t bg-white dark:bg-background px-6 py-4">
                <Button
                  type="button"
                  disabled={btnLoading}
                  className="w-full"
                  onClick={() => void handleFormSubmit()}
                >
                  {btnLoading ? (
                    <Loader className="w-4 h-4 animate-spin" />
                  ) : (
                    t("send_notification.send")
                  )}
                </Button>
              </div>
            </form>
          </FormikProvider>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SendNotificationModal;
