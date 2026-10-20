"use client";

import { FC, useEffect, useState } from "react";
import { useFormik, FormikProvider } from "formik";
import { useMutation, useQuery } from "react-query";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { reassignGuardValidationSchema } from "@/validation/validations";
import { reassignAssetGuardApi } from "@/actions/assetAction";
import { getGuardList } from "@/actions/authAction";

interface Props {
  open: boolean;
  close: () => void;
  t: (key: string) => string;
  asset: {
    _id: string;
    currentGuardId?: string | null;
    currentGuardName?: string | null;
    currentSiteIds?: string[] | null;
  } | null;
  onSuccess?: () => void;
}

const ReassignGuardModal: FC<Props> = ({ open, close, t, asset, onSuccess }) => {
  const [btnLoading, setBtnLoading] = useState(false);
  useHeadlessDialogEscapeClose(open, close);
  const primarySiteId = asset?.currentSiteIds?.[0] || undefined;

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: { toGuardId: "", notes: "" },
    validate: createZodValidator(reassignGuardValidationSchema(t)),
    onSubmit: async () => {},
  });

  const { data: guardsRes, isFetching } = useQuery(
    ["reassign-guards", primarySiteId, open],
    async () =>
      getGuardList({
        isActive: "1",
        isPermission: true,
        siteId: primarySiteId,
      }),
    { enabled: open && !!asset?._id, refetchOnWindowFocus: false }
  );

  const guards = ((guardsRes?.data || []) as {
    _id: string;
    name: string;
    assignedSite?: { _id?: string };
  }[]).filter((guard) => {
    if (guard._id === asset?.currentGuardId) return false;
    if (!primarySiteId || !guard.assignedSite?._id) return true;
    return String(guard.assignedSite._id) === String(primarySiteId);
  });

  useEffect(() => {
    if (open) {
      formik.resetForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, asset?._id]);

  const { mutateAsync: reassign } = useMutation(
    (payload: { toGuardId: string; notes?: string | null }) =>
      reassignAssetGuardApi(asset!._id, {
        fromGuardId: String(asset?.currentGuardId),
        toGuardId: payload.toGuardId,
        notes: payload.notes,
      }),
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          handleApiError(data);
        } else {
          toast.success(data?.message || t("asset.success_reassigned"));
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
      formik.setTouched({ toGuardId: true });
      return;
    }
    if (!asset?.currentGuardId) {
      toast.error(t("asset.not_with_guard"));
      return;
    }
    setBtnLoading(true);
    await reassign({
      toGuardId: formik.values.toGuardId,
      notes: formik.values.notes?.trim() || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent className="max-w-md overflow-hidden">
        <DialogHeader>
          <DialogTitle>{t("asset.reassign_guard")}</DialogTitle>
        </DialogHeader>
        <div className="dialog-body">
          <FormikProvider value={formik}>
            <div className="px-6 pt-5 pb-4 space-y-4">
              <p className="text-sm text-muted-foreground">
                {t("asset.current_holder")}: {asset?.currentGuardName || "-"}
              </p>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  {t("asset.select_guard")} <span className="text-red-500">*</span>
                </label>
                <Select
                  value={formik.values.toGuardId}
                  onValueChange={(value) => formik.setFieldValue("toGuardId", value)}
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue placeholder={isFetching ? t("common.loading") : t("asset.select_guard_placeholder")} />
                  </SelectTrigger>
                  <SelectContent
                    showSearch
                    searchPlaceholder={t("guard_module.search_employee") || t("common.search")}
                  >
                    <SelectGroup>
                      {guards.map((guard) => (
                        <SelectItem key={guard._id} value={guard._id}>
                          {guard.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {formik.touched.toGuardId && formik.errors.toGuardId && (
                  <span className="pt-1 text-red-600 text-sm block">{formik.errors.toGuardId as string}</span>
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
            {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("asset.reassign")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ReassignGuardModal;
