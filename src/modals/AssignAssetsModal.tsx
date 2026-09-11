"use client";

import { FC, useEffect, useMemo, useState } from "react";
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
import { createAssetAssignmentApi, getAssetHoldersApi, getAssetsApi } from "@/actions/assetAction";
import { AssetStatus } from "@/actions/clientCommon";

interface Props {
  open: boolean;
  close: () => void;
  t: (key: string) => string;
  defaultAsset?: { _id: string; name?: string; assetTag?: string; status?: number; isActive?: number } | null;
  onSuccess?: () => void;
}

const AssignAssetsModal: FC<Props> = ({ open, close, t, defaultAsset, onSuccess }) => {
  const [btnLoading, setBtnLoading] = useState(false);

  useHeadlessDialogEscapeClose(open, close);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      toUserId: "",
      assetIds: defaultAsset?._id ? [defaultAsset._id] : [],
      notes: "",
    },
    validate: createZodValidator(assignAssetsValidationSchema(t)),
    onSubmit: async () => {},
  });

  const { data: assetsRes, isFetching: loadingAssets } = useQuery(
    ["assign-asset-options", open],
    async () => getAssetsApi({ page: 1, limit: 200, status: AssetStatus.AVAILABLE, isActive: 1 }),
    { enabled: open, refetchOnWindowFocus: false }
  );

  const { data: holdersRes, isFetching: loadingHolders } = useQuery(
    ["asset-holders", "guard", open],
    async () => getAssetHoldersApi({ kind: "guard" }),
    { enabled: open, refetchOnWindowFocus: false }
  );

  const assets = useMemo(() => {
    const rows = (assetsRes?.data || []) as any[];
    if (
      defaultAsset?._id &&
      defaultAsset.isActive === 1 &&
      defaultAsset.status === AssetStatus.AVAILABLE &&
      !rows.some((row) => row._id === defaultAsset._id)
    ) {
      return [defaultAsset, ...rows];
    }
    return rows;
  }, [assetsRes, defaultAsset]);

  const holders = (holdersRes?.data || []) as { _id: string; name: string }[];

  useEffect(() => {
    if (!open) return;
    const canPreselect =
      !!defaultAsset?._id &&
      defaultAsset.isActive === 1 &&
      defaultAsset.status === AssetStatus.AVAILABLE;
    formik.setFieldValue("assetIds", canPreselect ? [defaultAsset._id] : []);
    formik.setFieldValue("toUserId", "");
    formik.setFieldValue("notes", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultAsset?._id]);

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
      formik.setTouched({ toUserId: true, assetIds: true });
      return;
    }
    const selected = assets.filter((asset: any) => formik.values.assetIds.includes(asset._id));
    if (selected.some((asset: any) => asset.isActive === 2 || asset.isActive === 0)) {
      toast.error(t("asset.assets_inactive"));
      return;
    }
    setBtnLoading(true);
    await assignAssets({
      toUserId: formik.values.toUserId,
      assetIds: formik.values.assetIds,
      notes: formik.values.notes?.trim() || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent className="max-w-lg overflow-hidden">
        <DialogHeader>
          <DialogTitle>{t("asset.assign_assets")}</DialogTitle>
        </DialogHeader>
        <div className="dialog-body">
          <FormikProvider value={formik}>
            <div className="px-6 pt-5 pb-4 space-y-4">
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
                      title: `${asset.assetTag || ""} ${asset.name || ""}`.trim(),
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
                  {t("asset.select_guard")} <span className="text-red-500">*</span>
                </label>
                <Select
                  value={formik.values.toUserId}
                  onValueChange={(value) => formik.setFieldValue("toUserId", value)}
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue placeholder={loadingHolders ? t("common.loading") : t("asset.select_guard_placeholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {holders.map((holder) => (
                        <SelectItem key={holder._id} value={holder._id}>
                          {holder.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {formik.touched.toUserId && formik.errors.toUserId && (
                  <span className="pt-1 text-red-600 text-sm block">{formik.errors.toUserId as string}</span>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">{t("asset.notes")}</label>
                <Textarea
                  name="notes"
                  value={formik.values.notes}
                  onChange={formik.handleChange}
                  rows={3}
                  className="w-full resize-none"
                />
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
