"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FC, useState } from "react";
import { ErrorMessage, FormikProvider, useFormik } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader } from "lucide-react";
import { createAssetCategoryApi, updateAssetCategoryApi } from "@/actions/assetAction";
import { assetCategoryValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";

interface EditCategoryData {
  _id?: string;
  categoryId?: string;
  title?: string;
}

interface Props {
  open: boolean;
  close: () => void;
  editData: EditCategoryData | null;
  t: (key: string) => string;
}

const AssetCategoryModal: FC<Props> = ({ open, close, editData, t }) => {
  const queryClient = useQueryClient();
  const [btnLoading, setBtnLoading] = useState(false);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      _id: editData?.categoryId || editData?._id || "",
      title: editData?.title || "",
    },
    validateOnBlur: false,
    validate: createZodValidator(assetCategoryValidationSchema(t)),
    onSubmit: async (values) => {
      setBtnLoading(true);
      if (editData) {
        await editCategory(values);
      } else {
        await addCategory({ title: values.title });
      }
    },
  });

  const refreshLists = () => {
    queryClient.invalidateQueries(["assetCategoryList"]);
    queryClient.invalidateQueries(["assetCategoriesActive"]);
    queryClient.invalidateQueries(["assetsList"]);
  };

  const { mutateAsync: addCategory } = useMutation(
    async (data: { title: string }) => createAssetCategoryApi(data),
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          handleApiError(data?.error, formik.setFieldError);
        } else {
          toast.success(data?.message || t("asset_category.success_created"));
          handleClose();
          refreshLists();
        }
        setBtnLoading(false);
      },
      onError: () => setBtnLoading(false),
    }
  );

  const { mutateAsync: editCategory } = useMutation(
    async (data: { _id: string; title: string }) => updateAssetCategoryApi(data),
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          handleApiError(data?.error, formik.setFieldError);
        } else {
          toast.success(data?.message || t("asset_category.success_updated"));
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
    setBtnLoading(false);
  };

  useHeadlessDialogEscapeClose(open, handleClose);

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
            {editData ? t("asset_category.edit_category") : t("asset_category.add_category")}
          </DialogTitle>
        </DialogHeader>
        <div className="dialog-body">
          <FormikProvider value={formik}>
            <form onSubmit={formik.handleSubmit} className="flex flex-col">
              <div className="px-6 pt-5 pb-4 space-y-4">
                <div>
                  <label htmlFor="category-title" className="block text-sm font-semibold mb-2">
                    {t("asset_category.category")}
                    <span className="text-red-500">*</span>
                  </label>
                  <Input
                    id="category-title"
                    type="text"
                    placeholder={t("asset_category.enter_category")}
                    {...formik.getFieldProps("title")}
                    className="w-full rounded-lg h-11"
                  />
                  <ErrorMessage name="title" component="span" className="pt-1 text-red-600 text-sm" />
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={btnLoading} className="w-full h-11 rounded-xl font-semibold">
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

export default AssetCategoryModal;
