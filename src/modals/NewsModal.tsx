"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FC, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQueryClient } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { toast } from "react-toastify";
import { Loader, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { addNewsApi, editNewsApi } from "@/actions/newsAction";
import { newsValidationSchema } from "@/validation/validations";

interface NewsData {
    _id: string;
    title: string;
    description: string;
}

interface Props {
    open: boolean;
    close: () => void;
    editData: NewsData | null;
    t: (key: string) => string;
}

const NewsModal: FC<Props> = ({ open, close, editData, t }) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const schema = newsValidationSchema(t);

    const { mutateAsync: addNews } = useMutation(
        async (data: { title: string; description: string }) => {
            return await addNewsApi(data);
        },
        {
            onSuccess: (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data?.message);
                    handleClose();
                    queryClient.invalidateQueries(["news-list"]);
                }
                setBtnLoading(false);
            },
            onError: () => {
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: editNewsData } = useMutation(
        async (data: { newsId: string; title: string; description: string }) => {
            const { newsId, ...rest } = data;
            return await editNewsApi({ _id: newsId, ...rest });
        },
        {
            onSuccess: (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data?.message);
                    handleClose();
                    queryClient.invalidateQueries(["news-list"]);
                }
                setBtnLoading(false);
            },
            onError: () => {
                setBtnLoading(false);
            },
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            newsId: editData?._id ?? "",
            title: editData?.title ?? "",
            description: editData?.description ?? "",
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            const payload = {
                title: values.title.trim(),
                description: values.description.trim(),
            };
            if (editData) {
                await editNewsData({ newsId: values.newsId, ...payload });
            } else {
                await addNews(payload);
            }
        },
    });

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError } = formik;

    useHeadlessDialogEscapeClose(open, handleClose);

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                if (!value) handleClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {editData ? t("news.edit_news") : t("news.add_news")}
                    </DialogTitle>
                </DialogHeader>
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="flex flex-col">
                            <div className="px-6 pt-5 pb-4 space-y-4">
                                <div>
                                    <label htmlFor="title" className="block text-sm font-medium mb-1">
                                        {t("news.title")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Input
                                        id="title"
                                        type="text"
                                        maxLength={100}
                                        placeholder={t("news.enter_title")}
                                        {...getFieldProps("title")}
                                    />
                                    <ErrorMessage name="title" component="span" className="pt-1 text-red-600 text-sm" />
                                </div>
                                <div>
                                    <label htmlFor="description" className="block text-sm font-medium mb-1">
                                        {t("news.description")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Textarea
                                        id="description"
                                        maxLength={1000}
                                        placeholder={t("news.enter_description")}
                                        className="min-h-[120px] resize-y"
                                        {...getFieldProps("description")}
                                    />
                                    <ErrorMessage name="description" component="span" className="pt-1 text-red-600 text-sm" />
                                </div>
                            </div>
                            <DialogFooter className="gap-2 px-6 pb-4">
                                <Button type="button" variant="outline" onClick={handleClose} disabled={btnLoading}>
                                    <X className="w-4 h-4 mr-1" />
                                    {t("common.cancel")}
                                </Button>
                                <Button type="submit" disabled={btnLoading}>
                                    {btnLoading ? (
                                        <Loader className="w-4 h-4 animate-spin" />
                                    ) : editData ? (
                                        t("common.update")
                                    ) : (
                                        t("common.save")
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

export default NewsModal;
