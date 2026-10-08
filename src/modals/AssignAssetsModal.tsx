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
import { MultiSelect } from "@/components/ui/multi-select";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { assignAssetsValidationSchema } from "@/validation/validations";
import { createAssetAssignmentApi, getAssetsApi } from "@/actions/assetAction";
import { getGuardList } from "@/actions/authAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import { AssetAssignmentLevel, AssetStatus, UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";

type CompanyAssignTarget = "site" | "employee";

interface Props {
  open: boolean;
  close: () => void;
  t: (key: string) => string;
  defaultAsset?: { _id: string; name?: string; serialNumber?: string; status?: number; isActive?: number } | null;
  onSuccess?: () => void;
  /** When set, overrides auth detection (site = assign to employee) */
  isSiteActor?: boolean;
}

const AssignAssetsModal: FC<Props> = ({ open, close, t, defaultAsset, onSuccess, isSiteActor: isSiteActorProp }) => {
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const userType = Number(adminData?.userType);
  // Site Supervisor assigns WITH_SITE assets to employees; Site Management is view-only.
  const isSiteActor =
    typeof isSiteActorProp === "boolean"
      ? isSiteActorProp
      : userType === UserType.SITE_SUPERVISOR;
  const [companyTarget, setCompanyTarget] = useState<CompanyAssignTarget>("site");
  const assignToEmployee = isSiteActor || companyTarget === "employee";
  const assignToEmployeeRef = useRef(assignToEmployee);
  assignToEmployeeRef.current = assignToEmployee;
  const assignLevel = assignToEmployee
    ? AssetAssignmentLevel.SITE_TO_GUARD
    : AssetAssignmentLevel.COMPANY_TO_SITE;
  const sourceStatus = isSiteActor ? AssetStatus.WITH_SITE : AssetStatus.AVAILABLE;
  const [btnLoading, setBtnLoading] = useState(false);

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
          mode: assignToEmployeeRef.current ? "toGuard" : "toSite",
        })
      )(values),
    onSubmit: async () => {},
  });

  const { data: assetsRes, isFetching: loadingAssets } = useQuery(
    ["assign-asset-options", open, sourceStatus, isSiteActor],
    async () => getAssetsApi({ page: 1, limit: 200, status: sourceStatus, isActive: 1 }),
    { enabled: open, refetchOnWindowFocus: false }
  );

  const { data: optionsRes, isFetching: loadingHolders } = useQuery(
    ["asset-assign-options", assignToEmployee ? "guard" : "site-supervisor", open],
    async () => {
      if (assignToEmployee) {
        return getGuardList({ isActive: "1", isPermission: true });
      }
      return siteSupervisorList({ isActive: "1", page: 1, limit: 500 });
    },
    { enabled: open, refetchOnWindowFocus: false }
  );

  const assets = useMemo(() => {
    const rows = (assetsRes?.data || []) as any[];
    if (
      defaultAsset?._id &&
      defaultAsset.isActive === 1 &&
      defaultAsset.status === sourceStatus &&
      !rows.some((row) => row._id === defaultAsset._id)
    ) {
      return [defaultAsset, ...rows];
    }
    return rows;
  }, [assetsRes, defaultAsset, sourceStatus]);

  const holders = useMemo(
    () =>
      ((optionsRes?.data || []) as { _id: string; name?: string; sites?: { name?: string }[] }[]).map(
        (row) => {
          const siteLabel = row.sites?.map((s) => s.name).filter(Boolean).join(", ");
          return {
            _id: row._id,
            name: siteLabel ? `${row.name || "-"} (${siteLabel})` : row.name || "-",
          };
        }
      ),
    [optionsRes]
  );

  useEffect(() => {
    if (!open) return;
    setCompanyTarget("site");
    const canPreselect =
      !!defaultAsset?._id &&
      defaultAsset.isActive === 1 &&
      defaultAsset.status === sourceStatus;
    formik.setFieldValue("assetIds", canPreselect ? [defaultAsset._id] : []);
    formik.setFieldValue("toSiteId", "");
    formik.setFieldValue("toUserId", "");
    formik.setFieldValue("notes", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultAsset?._id, sourceStatus]);

  useEffect(() => {
    if (!open || isSiteActor) return;
    formik.setFieldValue("toSiteId", "");
    formik.setFieldValue("toUserId", "");
    formik.setTouched({ toSiteId: false, toUserId: false, assetIds: formik.touched.assetIds });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyTarget]);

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
      level: assignLevel,
      toSiteId: assignToEmployee ? undefined : formik.values.toSiteId,
      toUserId: assignToEmployee ? formik.values.toUserId : undefined,
      assetIds: formik.values.assetIds,
      notes: formik.values.notes?.trim() || null,
    });
  };

  const dialogTitle = isSiteActor
    ? t("asset.assign_to_employee")
    : t("asset.assign_asset");

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent className="max-w-lg overflow-hidden">
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
        </DialogHeader>
        <div className="dialog-body">
          <FormikProvider value={formik}>
            <div className="px-6 pt-5 pb-4 space-y-4">
              {!isSiteActor && (
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">
                    {t("asset.assign_target")} <span className="text-red-500">*</span>
                  </label>
                  <Select
                    value={companyTarget}
                    onValueChange={(value) => setCompanyTarget(value as CompanyAssignTarget)}
                  >
                    <SelectTrigger className="w-full h-10">
                      <SelectValue placeholder={t("asset.assign_target_placeholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="site">{t("asset.assign_to_site")}</SelectItem>
                        <SelectItem value="employee">{t("asset.assign_to_employee")}</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  {t("asset.select_assets")} <span className="text-red-500">*</span>
                </label>
                {loadingAssets ? (
                  <div className="py-3 text-sm text-muted-foreground">{t("common.loading")}</div>
                ) : (
                  <MultiSelect
                    options={assets.map((asset: any) => ({
                      _id: asset._id,
                      title: `${asset.serialNumber || ""} ${asset.name || ""}`.trim(),
                    }))}
                    value={formik.values.assetIds}
                    onChange={(value) => formik.setFieldValue("assetIds", value)}
                    placeholder={t("asset.select_assets_placeholder")}
                  />
                )}
                {formik.touched.assetIds && formik.errors.assetIds && (
                  <span className="pt-1 text-red-600 text-sm block">{formik.errors.assetIds as string}</span>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  {assignToEmployee ? t("asset.select_guard") : t("asset.select_site")}{" "}
                  <span className="text-red-500">*</span>
                </label>
                <Select
                  value={assignToEmployee ? formik.values.toUserId : formik.values.toSiteId}
                  onValueChange={(value) =>
                    formik.setFieldValue(assignToEmployee ? "toUserId" : "toSiteId", value)
                  }
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue
                      placeholder={
                        loadingHolders
                          ? t("common.loading")
                          : assignToEmployee
                            ? t("asset.select_guard_placeholder")
                            : t("asset.select_site_placeholder")
                      }
                    />
                  </SelectTrigger>
                  <SelectContent
                    showSearch
                    searchPlaceholder={
                      assignToEmployee
                        ? t("guard_module.search_employee") || t("common.search")
                        : t("site.select_site_supervisor") || t("common.search")
                    }
                  >
                    <SelectGroup>
                      {holders.map((holder) => (
                        <SelectItem key={holder._id} value={holder._id}>
                          {holder.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {assignToEmployee
                  ? formik.touched.toUserId &&
                    formik.errors.toUserId && (
                      <span className="pt-1 text-red-600 text-sm block">
                        {formik.errors.toUserId as string}
                      </span>
                    )
                  : formik.touched.toSiteId &&
                    formik.errors.toSiteId && (
                      <span className="pt-1 text-red-600 text-sm block">
                        {formik.errors.toSiteId as string}
                      </span>
                    )}
              </div>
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
