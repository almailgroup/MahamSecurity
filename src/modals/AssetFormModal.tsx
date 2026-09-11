"use client";

import { FC, useEffect, useState, type ReactNode } from "react";
import { useFormik, FormikProvider } from "formik";
import { useMutation, useQuery } from "react-query";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import FileUploader from "@/components/ui/FileUploader";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { createAssetValidationSchema } from "@/validation/validations";
import { createAssetApi, getAssetCategoriesApi, updateAssetApi } from "@/actions/assetAction";
import { AssetCondition } from "@/actions/clientCommon";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { assetImageUrl } from "@/components/common/assets/assetPresentation";
import type { FileRejection } from "react-dropzone";

interface Props {
  open: boolean;
  close: () => void;
  t: (key: string) => string;
  editData?: any | null;
  onSuccess?: () => void;
}

type PhotoItem = {
  file?: File;
  name: string;
  fileUrl?: string;
  fileType?: string;
  fileSize?: number;
  preview?: string;
};

const MAX_PHOTOS = 5;
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;

const FieldLabel = ({
  htmlFor,
  required,
  children,
}: {
  htmlFor?: string;
  required?: boolean;
  children: ReactNode;
}) => (
  <label htmlFor={htmlFor} className="block text-sm font-medium text-foreground mb-1.5">
    {children}
    {required && <span className="text-red-500 ms-1">*</span>}
  </label>
);

const AssetFormModal: FC<Props> = ({ open, close, t, editData, onSuccess }) => {
  const [btnLoading, setBtnLoading] = useState(false);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);

  const { data: categoriesRes } = useQuery(
    ["assetCategoriesActive"],
    async () => {
      const response = await getAssetCategoriesApi({ isActive: 1, limit: 200 });
      if (response?.status === 2) return { data: [] };
      return response;
    },
    { enabled: open, refetchOnWindowFocus: false }
  );
  const resolveCategoryId = (value: any) => {
    if (!value) return "";
    if (typeof value === "object") return String(value._id || "");
    return String(value);
  };

  const categories = (() => {
    const rows = ((categoriesRes?.data || []) as { _id: string; title: string }[]).slice();
    const currentId = resolveCategoryId(editData?.category);
    const currentTitle = editData?.categoryName || editData?.category?.title;
    if (currentId && !rows.some((item) => item._id === currentId) && currentTitle) {
      rows.unshift({ _id: currentId, title: currentTitle });
    }
    return rows;
  })();

  const resetPhotos = () => {
    setPhotos((prev) => {
      prev.forEach((photo) => {
        if (photo.preview) URL.revokeObjectURL(photo.preview);
      });
      return [];
    });
  };

  const handleClose = () => {
    resetPhotos();
    setBtnLoading(false);
    close();
  };

  useHeadlessDialogEscapeClose(open, handleClose);

  useEffect(() => {
    if (!open) return;
    if (editData?.photos?.length) {
      setPhotos(
        editData.photos.map((photo: any) => ({
          name: photo.name,
          fileUrl: photo.fileUrl || photo.path,
          fileType: photo.fileType || photo.type,
          fileSize: photo.fileSize || photo.size,
        }))
      );
    } else {
      setPhotos([]);
    }
  }, [open, editData]);

  const { mutateAsync: saveAsset } = useMutation(
    async (payload: any) => {
      if (editData?._id) return updateAssetApi(editData._id, payload);
      return createAssetApi(payload);
    },
    {
      onSuccess: (data) => {
        if (data?.status === 2) {
          handleApiError(data, (field, message) => {
            formik.setFieldError(field, message);
            formik.setFieldTouched(field, true, false);
          });
        } else {
          toast.success(data?.message || (editData ? t("asset.success_updated") : t("asset.success_created")));
          onSuccess?.();
          handleClose();
        }
        setBtnLoading(false);
      },
      onError: (error: any) => {
        toast.error(error?.message || t("common.failed"));
        setBtnLoading(false);
      },
    }
  );

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      name: editData?.name || "",
      assetTag: editData?.assetTag || "",
      serialNumber: editData?.serialNumber || "",
      category: resolveCategoryId(editData?.category),
      condition: editData?.condition ?? AssetCondition.GOOD,
      description: editData?.description || "",
    },
    validate: createZodValidator(createAssetValidationSchema(t)),
    onSubmit: async (values) => {
      setBtnLoading(true);
      try {
        const existing = photos.filter((photo) => photo.fileUrl && !photo.file);
        const toUpload = photos.filter((photo) => photo.file).map((photo) => photo.file as File);
        const uploaded = toUpload.length ? await uploadS3File(toUpload, "asset") : [];
        const uploadedList = Array.isArray(uploaded) ? uploaded : uploaded ? [uploaded] : [];
        const newPhotos = uploadedList.map((item: any, index: number) => ({
          name: toUpload[index].name,
          fileUrl: item.path,
          fileType: toUpload[index].type,
          fileSize: toUpload[index].size,
        }));

        await saveAsset({
          name: values.name.trim(),
          assetTag: values.assetTag.trim(),
          serialNumber: values.serialNumber?.trim() || null,
          category: values.category,
          condition: Number(values.condition),
          description: values.description?.trim() || null,
          photos: [
            ...existing.map((photo) => ({
              name: photo.name,
              fileUrl: photo.fileUrl,
              fileType: photo.fileType,
              fileSize: photo.fileSize,
            })),
            ...newPhotos,
          ],
        });
      } catch (error: any) {
        toast.error(error?.message || t("common.failed"));
        setBtnLoading(false);
      }
    },
  });

  const handlePhotoChange = (files: File[]) => {
    const remaining = MAX_PHOTOS - photos.length;
    const next = files.slice(0, remaining).map((file) => ({
      file,
      name: file.name,
      fileType: file.type,
      fileSize: file.size,
      preview: URL.createObjectURL(file),
    }));
    setPhotos((prev) => [...prev, ...next]);
  };

  const handlePhotoReject = (rejections: FileRejection[]) => {
    if (!rejections.length) return;
    toast.error(t("asset.attachments_invalid_type"));
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => {
      const removed = prev[index];
      if (removed?.preview) URL.revokeObjectURL(removed.preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) handleClose();
      }}
    >
      <DialogContent className="max-w-lg overflow-hidden">
        <DialogHeader>
          <DialogTitle>{editData ? t("asset.edit_asset") : t("asset.add_asset")}</DialogTitle>
        </DialogHeader>
        <div className="dialog-body min-h-0 max-h-[70vh] overflow-y-auto">
          <FormikProvider value={formik}>
            <form onSubmit={formik.handleSubmit} className="flex flex-col">
              <div className="px-6 pt-5 pb-4 space-y-4">
                <div>
                  <FieldLabel htmlFor="asset-name" required>
                    {t("asset.name")}
                  </FieldLabel>
                  <Input
                    id="asset-name"
                    name="name"
                    groupClassName="w-full"
                    placeholder={t("asset.name")}
                    value={formik.values.name}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                  />
                  {formik.touched.name && formik.errors.name && (
                    <span className="pt-1 text-red-600 text-sm block">{formik.errors.name as string}</span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <FieldLabel htmlFor="asset-tag" required>
                      {t("asset.asset_tag")}
                    </FieldLabel>
                    <Input
                      id="asset-tag"
                      name="assetTag"
                      groupClassName="w-full"
                      placeholder={t("asset.asset_tag")}
                      value={formik.values.assetTag}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                    />
                    {formik.touched.assetTag && formik.errors.assetTag && (
                      <span className="pt-1 text-red-600 text-sm block">{formik.errors.assetTag as string}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <FieldLabel htmlFor="asset-serial">{t("asset.serial_number")}</FieldLabel>
                    <Input
                      id="asset-serial"
                      name="serialNumber"
                      groupClassName="w-full"
                      placeholder={t("asset.serial_number")}
                      value={formik.values.serialNumber}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                    />
                    {formik.touched.serialNumber && formik.errors.serialNumber && (
                      <span className="pt-1 text-red-600 text-sm block">{formik.errors.serialNumber as string}</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <FieldLabel required>{t("asset.category")}</FieldLabel>
                    <Select
                      value={formik.values.category || undefined}
                      onValueChange={(value) => formik.setFieldValue("category", value)}
                    >
                      <SelectTrigger className="w-full h-10">
                        <SelectValue placeholder={t("asset.select_category")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {categories.map((item) => (
                            <SelectItem key={item._id} value={item._id}>
                              {item.title}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    {formik.touched.category && formik.errors.category && (
                      <span className="pt-1 text-red-600 text-sm block">{formik.errors.category as string}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <FieldLabel required>{t("asset.condition")}</FieldLabel>
                    <Select
                      value={String(formik.values.condition)}
                      onValueChange={(value) => formik.setFieldValue("condition", Number(value))}
                    >
                      <SelectTrigger className="w-full h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value={String(AssetCondition.GOOD)}>{t("asset.condition_good")}</SelectItem>
                          <SelectItem value={String(AssetCondition.FAIR)}>{t("asset.condition_fair")}</SelectItem>
                          <SelectItem value={String(AssetCondition.DAMAGED)}>{t("asset.condition_damaged")}</SelectItem>
                          <SelectItem value={String(AssetCondition.LOST)}>{t("asset.condition_lost")}</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <FieldLabel htmlFor="asset-description">{t("asset.description")}</FieldLabel>
                  <Textarea
                    id="asset-description"
                    name="description"
                    placeholder={t("asset.description")}
                    value={formik.values.description}
                    onChange={formik.handleChange}
                    rows={3}
                    className="w-full resize-none"
                  />
                </div>

                <div>
                  <FieldLabel>{t("asset.photos")}</FieldLabel>
                  <FileUploader
                    onChange={handlePhotoChange}
                    onReject={handlePhotoReject}
                    selectedFiles={photos}
                    multiple
                    maxFiles={MAX_PHOTOS}
                    maxSize={MAX_PHOTO_SIZE}
                    accept={{ "image/png": [".png"], "image/jpeg": [".jpg", ".jpeg"], "image/webp": [".webp"] }}
                    selectFileText={t("common.select_file")}
                    fileTypeText={t("asset.attachments_hint")}
                    disabled={btnLoading || photos.length >= MAX_PHOTOS}
                  />
                  {photos.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {photos.map((photo, index) => {
                        const src = photo.preview || assetImageUrl(photo.fileUrl);
                        return (
                          <div
                            key={`${photo.name}-${index}`}
                            className="relative h-20 w-20 overflow-hidden rounded-lg border border-border bg-muted/30"
                          >
                            {src ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={src} alt={photo.name} title={photo.name} className="h-full w-full object-cover" />
                            ) : (
                              <span className="flex h-full items-center justify-center px-1 text-[10px] text-muted-foreground text-center">
                                {photo.name}
                              </span>
                            )}
                            <button
                              type="button"
                              className="absolute top-1 right-1 rounded-full bg-red-500 p-1 text-white shadow-md hover:bg-red-600"
                              onClick={() => removePhoto(index)}
                              aria-label={t("asset.remove_photo")}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={handleClose} disabled={btnLoading}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={btnLoading}>
                  {btnLoading ? (
                    <Loader className="w-4 h-4 animate-spin" />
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

export default AssetFormModal;
