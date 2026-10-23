"use client";

import { FC, useEffect, useMemo, useRef, useState } from "react";
import { useFormik, FormikProvider } from "formik";
import { useMutation, useQuery } from "react-query";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ModalMultiSelect } from "@/components/ui/modal-multi-select";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { assignAssetsValidationSchema } from "@/validation/validations";
import { createAssetAssignmentApi, getAssetsApi } from "@/actions/assetAction";
import { getGuardList } from "@/actions/authAction";
import { sitesList } from "@/actions/siteAction";
import { AssetAssignmentLevel, AssetStatus, UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";

interface Props {
  open: boolean;
  close: () => void;
  t: (key: string) => string;
  defaultAsset?: {
    _id: string;
    name?: string;
    serialNumber?: string;
    status?: number;
    isActive?: number;
    currentSiteIds?: any[];
  } | null;
  onSuccess?: () => void;
  /** When set, overrides auth detection (site supervisor assigns to an employee) */
  isSiteActor?: boolean;
}

const siteIdOf = (value: any) => {
  if (!value) return "";
  if (typeof value === "object") return String(value._id || "");
  return String(value);
};

const assetSiteId = (asset: { currentSiteIds?: any[] }) => {
  const current = Array.isArray(asset?.currentSiteIds) ? asset.currentSiteIds[0] : null;
  return siteIdOf(current);
};

const AssignAssetsModal: FC<Props> = ({ open, close, t, defaultAsset, onSuccess, isSiteActor: isSiteActorProp }) => {
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const userType = Number(adminData?.userType);
  const isSiteActor =
    typeof isSiteActorProp === "boolean"
      ? isSiteActorProp
      : userType === UserType.SITE_SUPERVISOR;
  const [btnLoading, setBtnLoading] = useState(false);
  const [assignTarget, setAssignTarget] = useState<"site" | "employee">("employee");
  const assignModeRef = useRef<"toSite" | "toGuard" | "toSiteThenGuard">("toGuard");

  useHeadlessDialogEscapeClose(open, close);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      toSiteId: "",
      toUserId: "",
      assetIds: defaultAsset?._id ? [defaultAsset._id] : [],
      notes: "",
    },
    validate: (values) =>
      createZodValidator(
        assignAssetsValidationSchema(t, {
          mode: assignModeRef.current,
        })
      )(values),
    onSubmit: async () => {},
  });

  const companyAssignsToEmployee = !isSiteActor && assignTarget === "employee";
  const assignToEmployee = isSiteActor || companyAssignsToEmployee;
  const assignMode: "toSite" | "toGuard" | "toSiteThenGuard" = isSiteActor
    ? "toGuard"
    : assignToEmployee
      ? "toSiteThenGuard"
      : "toSite";
  assignModeRef.current = assignMode;

  const { data: sitesRes, isFetching: loadingSites } = useQuery(
    ["asset-assign-sites", open],
    async () => sitesList({ isActive: "1", isPermission: true }),
    { enabled: open && !isSiteActor, refetchOnWindowFocus: false }
  );

  const { data: assetsRes, isFetching: loadingAssets } = useQuery(
    ["assign-asset-options", open, assignToEmployee, formik.values.toSiteId],
    async () =>
      getAssetsApi({
        page: 1,
        limit: 200,
        status: assignToEmployee && !isSiteActor ? undefined : isSiteActor ? AssetStatus.WITH_SITE : AssetStatus.AVAILABLE,
        isActive: 1,
      }),
    {
      enabled: open && (isSiteActor || !!formik.values.toSiteId),
      refetchOnWindowFocus: false,
    }
  );

  const { data: guardsRes, isFetching: loadingGuards } = useQuery(
    ["asset-assign-guards", formik.values.toSiteId, open, assignToEmployee],
    async () =>
      getGuardList({
        isActive: "1",
        isPermission: true,
        siteId: isSiteActor ? undefined : formik.values.toSiteId,
      }),
    { enabled: open && assignToEmployee, refetchOnWindowFocus: false }
  );

  const assets = useMemo(() => {
    const rows = (assetsRes?.data || []) as any[];
    const selectedSite = formik.values.toSiteId;
    const matches = (asset: any) => {
      if (asset.isActive === 2 || asset.isActive === 0) return false;
      if (isSiteActor) return Number(asset.status) === AssetStatus.WITH_SITE;
      if (!selectedSite) return false;
      if (!assignToEmployee) return Number(asset.status) === AssetStatus.AVAILABLE;
      return (
        Number(asset.status) === AssetStatus.AVAILABLE ||
        (Number(asset.status) === AssetStatus.WITH_SITE && assetSiteId(asset) === selectedSite)
      );
    };
    const filtered = rows.filter(matches);
    if (defaultAsset?._id && matches(defaultAsset) && !filtered.some((row) => row._id === defaultAsset._id)) {
      return [defaultAsset, ...filtered];
    }
    return filtered;
  }, [assetsRes, defaultAsset, formik.values.toSiteId, isSiteActor, assignToEmployee]);

  const sites = ((sitesRes?.data || []) as { _id: string; name?: string }[]).map((site) => ({
    _id: site._id,
    name: site.name || "-",
  }));

  const guards = useMemo(
    () =>
      ((guardsRes?.data || []) as { _id: string; name?: string; assignedSite?: { name?: string } }[]).map(
        (row) => ({
          _id: row._id,
          name: row.assignedSite?.name ? `${row.name || "-"} (${row.assignedSite.name})` : row.name || "-",
        })
      ),
    [guardsRes]
  );

  useEffect(() => {
    if (!open) return;
    const presetSite =
      defaultAsset && Number(defaultAsset.status) === AssetStatus.WITH_SITE ? assetSiteId(defaultAsset) : "";
    formik.setFieldValue("assetIds", defaultAsset?._id ? [defaultAsset._id] : []);
    formik.setFieldValue("toSiteId", presetSite);
    formik.setFieldValue("toUserId", "");
    formik.setFieldValue("notes", "");
    setAssignTarget("site");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultAsset?._id]);

  useEffect(() => {
    if (!open || isSiteActor) return;
    formik.setFieldValue("toUserId", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formik.values.toSiteId]);

  const { mutateAsync: assignAssets } = useMutation(
    (payload: any) => createAssetAssignmentApi(payload),
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          handleApiError(data);
        } else {
          toast.success(data?.message || t("asset.success_assigned"));
          onSuccess?.();
          close();
        }
        setBtnLoading(false);
      },
      onError: (error: any) => {
        toast.error(error?.message || t("common.failed"));
        setBtnLoading(false);
      },
    }
  );

  const handleSubmit = async () => {
    const errors = await formik.validateForm();
    if (Object.keys(errors).length) {
      formik.setTouched({
        toSiteId: true,
        toUserId: true,
        assetIds: true,
      });
      return;
    }
    const selected = assets.filter((asset: any) => formik.values.assetIds.includes(asset._id));
    if (selected.some((asset: any) => asset.isActive === 2 || asset.isActive === 0)) {
      toast.error(t("asset.assets_inactive"));
      return;
    }
    setBtnLoading(true);
    await assignAssets({
      level: assignToEmployee ? AssetAssignmentLevel.SITE_TO_GUARD : AssetAssignmentLevel.COMPANY_TO_SITE,
      toSiteId: assignToEmployee ? undefined : formik.values.toSiteId,
      toUserId: assignToEmployee ? formik.values.toUserId : undefined,
      assetIds: formik.values.assetIds,
      notes: formik.values.notes?.trim() || null,
    });
  };

  const dialogTitle = isSiteActor ? t("asset.assign_to_employee") : t("asset.assign_asset");

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent className="max-w-lg overflow-visible">
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
        </DialogHeader>
        <div className="dialog-body overflow-visible">
          <FormikProvider value={formik}>
            <div className="px-6 pt-5 pb-4 space-y-4">
              {!isSiteActor && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">
                      {t("asset.site")} <span className="text-red-500">*</span>
                    </label>
                    <Select
                      value={formik.values.toSiteId || undefined}
                      onValueChange={(value) => {
                        formik.setFieldValue("toSiteId", value);
                        formik.setFieldValue("toUserId", "");
                        formik.setFieldValue("assetIds", []);
                        setAssignTarget("site");
                      }}
                    >
                      <SelectTrigger className="w-full h-10">
                        <SelectValue
                          placeholder={loadingSites ? t("common.loading") : t("asset.select_site_placeholder")}
                        />
                      </SelectTrigger>
                      <SelectContent showSearch searchPlaceholder={t("common.search")}>
                        <SelectGroup>
                          {sites.map((site) => (
                            <SelectItem key={site._id} value={site._id}>
                              {site.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    {formik.touched.toSiteId && formik.errors.toSiteId && (
                      <span className="pt-1 text-red-600 text-sm block">{formik.errors.toSiteId as string}</span>
                    )}
                  </div>
                  {formik.values.toSiteId ? (
                    <div>
                      <label className="block text-sm font-medium text-foreground mb-1.5">
                        {t("asset.assignment_level")}
                      </label>
                      <Select
                        value={assignTarget}
                        onValueChange={(value) => {
                          const next = value === "site" ? "site" : "employee";
                          setAssignTarget(next);
                          if (next === "site") formik.setFieldValue("toUserId", "");
                          formik.setFieldValue("assetIds", []);
                        }}
                      >
                        <SelectTrigger className="w-full h-10">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="site">{t("asset.assign_to_site")}</SelectItem>
                            <SelectItem value="employee">{t("asset.assign_to_employee")}</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                  ) : null}
                </>
              )}
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  {t("asset.select_assets")} <span className="text-red-500">*</span>
                </label>
                {loadingAssets ? (
                  <div className="flex h-10 items-center rounded-md border border-border px-3 text-sm text-muted-foreground">
                    {t("common.loading")}
                  </div>
                ) : (
                  <ModalMultiSelect
                    options={assets.map((asset: any) => ({
                      _id: asset._id,
                      title: `${asset.serialNumber || ""} ${asset.name || ""}`.trim(),
                    }))}
                    value={formik.values.assetIds}
                    onChange={(value) => formik.setFieldValue("assetIds", value)}
                    placeholder={t("asset.select_assets_placeholder")}
                    disabled={!isSiteActor && !formik.values.toSiteId}
                  />
                )}
                {!loadingAssets && (isSiteActor || !!formik.values.toSiteId) && assets.length === 0 ? (
                  <p className="pt-1 text-sm text-muted-foreground">
                    {t("asset.no_assets_to_assign") || "No assets available to assign."}
                  </p>
                ) : null}
                {formik.touched.assetIds && formik.errors.assetIds && (
                  <span className="pt-1 text-red-600 text-sm block">{formik.errors.assetIds as string}</span>
                )}
              </div>
              {assignToEmployee && (isSiteActor || !!formik.values.toSiteId) && (
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">
                    {t("asset.select_guard")} <span className="text-red-500">*</span>
                  </label>
                  <Select
                    value={formik.values.toUserId || undefined}
                    onValueChange={(value) => formik.setFieldValue("toUserId", value)}
                  >
                    <SelectTrigger className="w-full h-10">
                      <SelectValue
                        placeholder={
                          loadingGuards ? t("common.loading") : t("asset.select_guard_placeholder")
                        }
                      />
                    </SelectTrigger>
                    <SelectContent showSearch searchPlaceholder={t("guard_module.search_employee") || t("common.search")}>
                      <SelectGroup>
                        {guards.map((guard) => (
                          <SelectItem key={guard._id} value={guard._id}>
                            {guard.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {formik.touched.toUserId && formik.errors.toUserId && (
                    <span className="pt-1 text-red-600 text-sm block">{formik.errors.toUserId as string}</span>
                  )}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">{t("asset.notes")}</label>
                <Textarea
                  name="notes"
                  value={formik.values.notes}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  maxLength={255}
                  rows={3}
                  className="w-full resize-none"
                />
                {formik.touched.notes && formik.errors.notes && (
                  <span className="pt-1 text-red-600 text-sm block">{formik.errors.notes as string}</span>
                )}
              </div>
            </div>
          </FormikProvider>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close} disabled={btnLoading}>
            {t("common.cancel")}
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={btnLoading}>
            {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("asset.assign")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AssignAssetsModal;
