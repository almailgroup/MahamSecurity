"use client";

import { FC, useEffect, useState, type ReactNode } from "react";
import { useFormik, FormikProvider } from "formik";
import { useQuery } from "react-query";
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
import {
  createAssetApi,
  getAssetCategoriesApi,
  updateAssetApi,
  type AssetPayload,
  type AssetPhoto,
} from "@/actions/assetAction";
import { AssetCondition } from "@/actions/clientCommon";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { mapUploadedDocumentsWithThumbnails } from "@/helpers/s3ThumbnailHelper";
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
  thumbnail?: string | null;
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

  const emptyValues = {
    name: "",
    serialNumber: "",
    category: "",
    condition: AssetCondition.GOOD,
    description: "",
  };

  const formValuesFromEdit = (data: any) => ({
    name: data?.name || "",
    serialNumber: data?.serialNumber || "",
    category: resolveCategoryId(data?.category),
    condition: data?.condition ?? AssetCondition.GOOD,
    description: data?.description || "",
  });

  const resetPhotos = () => {
    setPhotos((prev) => {
      prev.forEach((photo) => {
        if (photo.preview) URL.revokeObjectURL(photo.preview);
      });
      return [];
    });
  };

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: editData ? formValuesFromEdit(editData) : emptyValues,
    validate: createZodValidator(createAssetValidationSchema(t)),
    onSubmit: async (values) => {
      setBtnLoading(true);
      try {
        const existing: AssetPhoto[] = photos
          .filter((photo): photo is PhotoItem & { fileUrl: string } => !!photo.fileUrl && !photo.file)
          .map((photo) => ({
            name: photo.name,
            fileUrl: photo.fileUrl,
            fileType: photo.fileType ?? null,
            fileSize: photo.fileSize ?? null,
            thumbnail: photo.thumbnail || "",
          }));
        const toUpload = photos.filter((photo) => photo.file).map((photo) => photo.file as File);
        let newPhotos: AssetPhoto[] = [];
        if (toUpload.length) {
          const uploaded = await uploadS3File(toUpload, "asset");
          const uploadedList = Array.isArray(uploaded) ? uploaded : uploaded ? [uploaded] : [];
          const withThumbs = await mapUploadedDocumentsWithThumbnails(toUpload, uploadedList);
          newPhotos = withThumbs.map((doc) => ({
            name: doc.name,
            fileUrl: doc.path,
            fileType: doc.type,
            fileSize: doc.size,
            thumbnail: doc.thumbnail || "",
          }));
        }

        const payload: AssetPayload = {
          name: values.name.trim(),
          serialNumber: values.serialNumber.trim(),
          category: values.category,
          condition: Number(values.condition),
          description: values.description?.trim() || null,
          photos: [...existing, ...newPhotos],
        };

        const data = editData?._id
          ? await updateAssetApi(editData._id, payload)
          : await createAssetApi(payload);

        if (data?.status === 2) {
          handleApiError(data, (field, message) => {
            formik.setFieldError(field, message);
            formik.setFieldTouched(field, true, false);
          });
          setBtnLoading(false);
          return;
        }

        toast.success(
          data?.message || (editData ? t("asset.success_updated") : t("asset.success_created"))
        );
        formik.resetForm({ values: emptyValues });
        resetPhotos();
        setBtnLoading(false);
        onSuccess?.();
        close();
      } catch (error: any) {
        toast.error(error?.message || t("common.failed"));
        setBtnLoading(false);
      }
    },
  });

  const handleClose = () => {
    formik.resetForm({
      values: editData ? formValuesFromEdit(editData) : emptyValues,
    });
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
          thumbnail: photo.thumbnail || "",
        }))
      );
    } else {
      resetPhotos();
    }
    if (!editData) {
      formik.resetForm({ values: emptyValues });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when modal opens / edit target changes
  }, [open, editData]);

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
                    maxLength={50}
                    value={formik.values.name}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                  />
                  {formik.touched.name && formik.errors.name && (
                    <span className="pt-1 text-red-600 text-sm block">{formik.errors.name as string}</span>
                  )}
                </div>

                <div>
                  <FieldLabel htmlFor="asset-serial" required>
                    {t("asset.serial_number")}
                  </FieldLabel>
                  <Input
                    id="asset-serial"
                    name="serialNumber"
                    groupClassName="w-full"
                    placeholder={t("asset.serial_number")}
                    maxLength={50}
                    value={formik.values.serialNumber}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                  />
                  {formik.touched.serialNumber && formik.errors.serialNumber && (
                    <span className="pt-1 text-red-600 text-sm block">{formik.errors.serialNumber as string}</span>
                  )}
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
                    maxLength={255}
                    value={formik.values.description}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    rows={3}
                    className="w-full resize-none"
                  />
                  {formik.touched.description && formik.errors.description && (
                    <span className="pt-1 text-red-600 text-sm block">{formik.errors.description as string}</span>
                  )}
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
