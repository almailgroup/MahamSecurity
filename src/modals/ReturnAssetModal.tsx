"use client";

import { FC, useEffect, useState } from "react";
import { useFormik, FormikProvider } from "formik";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { returnAssetByIdApi } from "@/actions/assetAction";
import { AssetStatus, UserType } from "@/actions/clientCommon";

const NOTES_MAX = 255;

interface Props {
  open: boolean;
  close: () => void;
  t: (key: string) => string;
  asset: { _id: string; name?: string | null; status?: number | null } | null;
  userType?: number;
  onSuccess?: () => void;
}

const ReturnAssetModal: FC<Props> = ({ open, close, t, asset, userType, onSuccess }) => {
  const [btnLoading, setBtnLoading] = useState(false);
  const isGuardActor = Number(userType) === UserType.GUARD;
  const isSiteActor = Number(userType) === UserType.SITE_MANAGEMENT;
  const isWithSite = Number(asset?.status) === AssetStatus.WITH_SITE;
  useHeadlessDialogEscapeClose(open, close);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      notes: "",
      returnTo: "company" as "company" | "site",
    },
    onSubmit: async () => {},
  });

  useEffect(() => {
    if (open) {
      formik.resetForm({
        values: { notes: "", returnTo: "company" },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, asset?._id]);

  const { mutateAsync: returnAsset } = useMutation(
    (payload: { notes?: string | null; returnTo?: "company" | "site" }) =>
      returnAssetByIdApi(asset!._id, payload),
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          handleApiError(data);
        } else {
          toast.success(data?.message || t("asset.success_returned"));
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
    const notes = formik.values.notes.trim();
    if (notes.length > NOTES_MAX) {
      formik.setFieldError("notes", t("asset.notes_max"));
      return;
    }
    if (!asset?._id) return;
    setBtnLoading(true);
    await returnAsset({
      notes: notes || null,
      ...(isGuardActor ? { returnTo: formik.values.returnTo } : {}),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent className="max-w-md overflow-hidden">
        <DialogHeader>
          <DialogTitle>{t("asset.return_confirm_title")}</DialogTitle>
        </DialogHeader>
        <div className="dialog-body">
          <FormikProvider value={formik}>
            <div className="px-6 pt-5 pb-4 space-y-4">
              {!isGuardActor && (
                <p className="text-sm text-muted-foreground">
                  {isSiteActor && !isWithSite
                    ? t("asset.return_to_site_confirm")
                    : t("asset.return_confirm_text")}
                </p>
              )}
              {asset?.name && (
                <p className="text-sm text-muted-foreground">
                  {t("asset.name")}: <span className="text-foreground font-medium">{asset.name}</span>
                </p>
              )}
              {isGuardActor && (
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">
                    {t("asset.return_target_title")} <span className="text-red-500">*</span>
                  </label>
                  <Select
                    value={formik.values.returnTo}
                    onValueChange={(value) =>
                      formik.setFieldValue("returnTo", value as "company" | "site")
                    }
                  >
                    <SelectTrigger className="w-full h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="company">{t("asset.return_to_company")}</SelectItem>
                        <SelectItem value="site">{t("asset.return_to_site")}</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  {t("asset.notes")}
                </label>
                <Textarea
                  name="notes"
                  value={formik.values.notes}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  placeholder={t("asset.return_notes_placeholder")}
                  className="min-h-[96px]"
                  maxLength={NOTES_MAX}
                />
                {formik.errors.notes && (
                  <span className="pt-1 text-red-600 text-sm block">{formik.errors.notes}</span>
                )}
              </div>
            </div>
            <DialogFooter className="px-6 pb-5 gap-2">
              <Button type="button" variant="outline" onClick={close} disabled={btnLoading}>
                {t("common.cancel")}
              </Button>
              <Button type="button" onClick={handleSubmit} disabled={btnLoading || !asset?._id}>
                {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("asset.return_asset")}
              </Button>
            </DialogFooter>
          </FormikProvider>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ReturnAssetModal;
