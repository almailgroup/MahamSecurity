"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useMemo, useEffect, useRef } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X, Search } from "lucide-react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { sitesList } from "@/actions/siteAction";
import 'react-time-picker/dist/TimePicker.css';
import { shiftingList } from "@/actions/shiftingAction";
import { shiftingAddValidationSchema, shiftingEditValidationSchema } from "@/validation/validations";
import { addScheduling, AddSchedulingPayload, editScheduling, EditSchedulingPayload, SchedulingPayload } from "@/actions/schedulingAction";
import { getGuardList } from "@/actions/authAction";
import { getInstructionList } from "@/actions/instruction";

interface Props {
    open: boolean;
    close: () => void;
    editData: SchedulingPayload | null;
    t: (key: string) => string
}

const ShiftingModal: FC<Props> = ({
    open,
    close,
    editData, t
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const [listSiteData, setListSiteData] = useState<any>([]);
    const [selectedSiteId, setSelectedSiteId] = useState<string>("");

    const schemaAdd = shiftingAddValidationSchema(t);
    const schemaEdit = shiftingEditValidationSchema(t);
    const schema = editData ? schemaEdit : schemaAdd;

    const { data: siteData, refetch: listSiteIsFetching, isFetching } = useQuery(
        useMemo(() => ["siteList"], []),
        async () => {
            const response = await sitesList({})
            if (response?.status == 2) {
                handleApiError(response)
            }
            return response?.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        },
    )

    // Update the shifting data query to use selectedSiteId
    const { data: shiftingData, isFetching: shiftIsFetching } = useQuery(
        useMemo(() => ["shift-list", selectedSiteId], [selectedSiteId]),
        async () => {
            if (selectedSiteId) {
                const response = await shiftingList({ siteId: selectedSiteId })
                return response?.data
            }
            return null;
        },
        {
            enabled: !!selectedSiteId,
            refetchOnWindowFocus: false,
        },
    )

    const { data: guardData, isFetching: guardFetching } = useQuery(
        useMemo(() => ["guard-list"], []),
        async () => {
            const response = await getGuardList({})
            return response?.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        },
    )

    // Update the instructions data query to use selectedSiteId
    const { data: instructionsData, isFetching: instructionFetching } = useQuery(
        useMemo(() => ["instruction-list", selectedSiteId], [selectedSiteId]),
        async () => {
            if (selectedSiteId) {
                const response = await getInstructionList({ siteId: selectedSiteId })
                return response?.data
            }
            return null;
        },
        {
            enabled: !!selectedSiteId,
            refetchOnWindowFocus: false,
        },
    )

    const { mutateAsync: addSchedulingApi } = useMutation(
        async (data: AddSchedulingPayload) => {
            return await addScheduling(data);
        },
        {
            onSuccess: (data) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    const message = data?.message;
                    toast.success(message);
                    handleClose();
                    queryClient.invalidateQueries(['scheduling-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: editSchedulingApi } = useMutation(
        async (data: EditSchedulingPayload) => {
            return await editScheduling(data);
        },
        {
            onSuccess: (data) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    const message = data?.message;
                    toast.success(message);
                    handleClose();
                    queryClient.invalidateQueries(['scheduling-list']);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            schedulingId: editData?._id ?? "",
            guardId: editData?.guard?._id ?? "",
            siteId: editData?.site?._id ?? "",
            shiftId: editData?.shift?._id ?? "",
            fromDate: editData?.fromDate ?? "",
            toDate: editData?.toDate ?? "",
            instructions: editData?.instructions ?? [],
        },
        validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            if (editData) {
                await editSchedulingApi(values)
                setBtnLoading(false)
            } else {
                await addSchedulingApi(values);
            }
        },
    });

    // Set initial selected site ID when editing or when form initializes
    useEffect(() => {
        if (editData?.site?._id) {
            setSelectedSiteId(editData.site._id);
        }
    }, [editData]);

    const handleClose = () => {
        close();
        resetForm();
        setBtnLoading(false);
        setListSiteData([]);
        setSelectedSiteId(""); // Reset selected site
    };

    // Handle site selection change
    const handleSiteChange = (siteId: string) => {
        setFieldValue("siteId", siteId);
        setSelectedSiteId(siteId);
        // Reset shift and instructions selection when site changes
        setFieldValue("shiftId", "");
        setFieldValue("instructions", []);
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values } = formik;

    return (
        <>
            <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={handleClose}>
                <DialogBackdrop className="fixed inset-0 bg-black/60" />
                <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                    <div className="fixed inset-0 flex justify-center items-start mt-10">
                        <DialogPanel
                            transition
                            className="w-full max-w-md rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                        >
                            <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                                <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight">
                                    {editData ? t("scheduling.edit_scheduling") : t("scheduling.add_scheduling")}
                                </DialogTitle>

                                <Button onClick={close} variant={"outline"} className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg">
                                    <X className="h-3 w-3" />
                                </Button>
                            </div>
                            <div className="dialog-body">
                                <FormikProvider value={formik}>
                                    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                                        <div>
                                            <label htmlFor="guardId" className="block text-sm font-medium mb-1">
                                                {t("scheduling.guard")}
                                            </label>

                                            <Select
                                                value={getFieldProps("guardId").value}
                                                onValueChange={(value) => setFieldValue("guardId", value)}
                                            >
                                                <SelectTrigger className="input-class h-10 text-md">
                                                    <SelectValue placeholder={t("scheduling.select_guard")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {guardData?.map((guard: any) => (
                                                        <SelectItem key={guard._id} value={guard._id} className="text-md">
                                                            {guard.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage name="guardId" component="p" className="text-red-600 text-md mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="siteId" className="block text-sm font-medium mb-1">
                                                {t("shifting.site")}
                                            </label>

                                            <Select
                                                value={getFieldProps("siteId").value}
                                                onValueChange={handleSiteChange}
                                            >
                                                <SelectTrigger className="input-class h-10 text-md">
                                                    <SelectValue placeholder={t("shifting.select_site")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {siteData?.map((site: any) => (
                                                        <SelectItem key={site._id} value={site._id} className="text-md">
                                                            {site.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage name="siteId" component="p" className="text-red-600 text-md mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="shiftId" className="block text-sm font-medium mb-1">
                                                {t("shifting.shifting")}
                                            </label>

                                            <Select
                                                value={getFieldProps("shiftId").value}
                                                onValueChange={(value) => setFieldValue("shiftId", value)}
                                                disabled={!selectedSiteId || shiftIsFetching}
                                            >
                                                <SelectTrigger className="input-class h-10 text-md">
                                                    <SelectValue placeholder={
                                                        !selectedSiteId
                                                            ? t("scheduling.select_site_first")
                                                            : shiftIsFetching
                                                                ? t("scheduling.loading_shifts")
                                                                : t("scheduling.select_shift")
                                                    } />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {shiftingData?.map((shift: any) => (
                                                        <SelectItem key={shift._id} value={shift._id} className="text-md">
                                                            {shift.shiftName}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage name="shiftId" component="p" className="text-red-600 text-md mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="instructions" className="block text-sm font-medium mb-1">
                                                {t("scheduling.instructions")}
                                            </label>

                                            <Select
                                                value={getFieldProps("instructions").value}
                                                onValueChange={(value) => setFieldValue("instructions", value)}
                                                disabled={!selectedSiteId || instructionFetching}
                                            >
                                                <SelectTrigger className="input-class h-10 text-md">
                                                    <SelectValue placeholder={
                                                        !selectedSiteId
                                                            ? t("scheduling.select_site_first")
                                                            : instructionFetching
                                                                ? t("scheduling.loading_instructions")
                                                                : t("scheduling.select_instruction")
                                                    } />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {instructionsData?.map((instruction: any) => (
                                                        <SelectItem key={instruction._id} value={instruction._id} className="text-md">
                                                            {instruction.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage name="instructions" component="p" className="text-red-600 text-md mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="fromDate" className="block text-sm font-medium mb-1">
                                                {t("scheduling.from_date")}
                                            </label>
                                            <Input
                                                type="date"
                                                {...getFieldProps("fromDate")}
                                                className="input-class h-10"
                                            />
                                            <ErrorMessage name="fromDate" component="p" className="text-red-600 text-md mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="toDate" className="block text-sm font-medium mb-1">
                                                {t("scheduling.to_date")}
                                            </label>
                                            <Input
                                                type="date"
                                                {...getFieldProps("toDate")}
                                                className="input-class h-10"
                                            />
                                            <ErrorMessage name="toDate" component="p" className="text-red-600 text-md mt-1" />
                                        </div>

                                        <div className="border-t border-border pt-4">
                                            <Button type="submit" disabled={btnLoading} className="w-full">
                                                {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("site.submit")}
                                            </Button>
                                        </div>
                                    </form>
                                </FormikProvider>
                            </div>
                        </DialogPanel>
                    </div>
                </div >
            </Dialog >
        </>
    );
};
export default ShiftingModal;