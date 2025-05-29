"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FC, useState, useMemo, useEffect, useRef } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X, Search, Calendar } from "lucide-react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { sitesList } from "@/actions/siteAction";
import 'react-time-picker/dist/TimePicker.css';
import { shiftingList } from "@/actions/shiftingAction";
import { schedulingEditValidationSchema, schedulingValidationSchema, shiftingAddValidationSchema, shiftingEditValidationSchema } from "@/validation/validations";
import { addScheduling, AddSchedulingPayload, editScheduling, EditSchedulingPayload, SchedulingPayload } from "@/actions/schedulingAction";
import { getGuardList } from "@/actions/authAction";
import { getInstructionList } from "@/actions/instruction";
import { MultiSelect } from "@/components/ui/multi-select";
import { InputIcon } from "@/components/ui/input-icon";
import moment from "moment";
const todayDate = new Date().toISOString().split("T")[0];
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

    // Check if fields should be disabled (when editing and fromDate is less than current date)
    const shouldDisableFields = useMemo(() => {
        if (!editData?.fromDate) return false;
        const fromDate = new Date(editData.fromDate).toISOString().split("T")[0];
        return fromDate < todayDate;
    }, [editData?.fromDate]);

    const schema = editData ? schedulingEditValidationSchema(t) : schedulingValidationSchema(t);
    const { data: siteData, refetch: listSiteIsFetching, isFetching } = useQuery(
        useMemo(() => ["siteList"], []),
        async () => {
            const response = await sitesList({ isActive: "1" })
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
                const response = await shiftingList({ siteId: selectedSiteId, isActive: "1" })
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
            const response = await getGuardList({ isActive: "1" })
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
            fromDate: editData?.fromDate ? new Date(editData.fromDate).toISOString().split("T")[0] : "",
            toDate: editData?.toDate ? new Date(editData.toDate).toISOString().split("T")[0] : "",
            instructions: Array.isArray(editData?.instructions) ?
                editData.instructions.map((instruction: any) =>
                    typeof instruction === "string" ? instruction : instruction._id,
                ) : []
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

        // Clear the siteId error and reset touched state
        setFieldError("siteId", "");
        setFieldTouched("siteId", false);

        // Reset shift and instructions selection when site changes
        setFieldValue("shiftId", "");
        setFieldValue("instructions", []);

        // Also clear errors for dependent fields since they're being reset
        setFieldError("shiftId", "");
        setFieldError("instructions", "");
    };

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, values, setFieldTouched } = formik;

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

                                            {/* <Select
                                                value={getFieldProps("guardId").value}
                                                onValueChange={(value) => setFieldValue("guardId", value)}
                                                disabled={shouldDisableFields}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("scheduling.select_guard")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {guardData?.map((guard: any) => (
                                                        <SelectItem key={guard._id} value={guard._id} className="text-sm">
                                                            {guard.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select> */}
                                            <Select
                                                value={getFieldProps("guardId").value}
                                                onValueChange={(value) => setFieldValue("guardId", value)}
                                                disabled={shouldDisableFields}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("scheduling.select_guard")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {guardData && guardData.length > 0 ? (
                                                        guardData.map((guard: any) => (
                                                            <SelectItem key={guard._id} value={guard._id} className="text-sm">
                                                                {guard.name}
                                                            </SelectItem>
                                                        ))
                                                    ) : (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            {guardFetching ? t("common.loading") : t("common.no_guards_found")}
                                                        </div>
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage name="guardId" component="p" className="text-red-600 text-sm mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="siteId" className="block text-sm font-medium mb-1">
                                                {t("shifting.site")}
                                            </label>

                                            {/* <Select
                                                value={getFieldProps("siteId").value}
                                                onValueChange={handleSiteChange}
                                                disabled={shouldDisableFields}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("shifting.select_site")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {siteData?.map((site: any) => (
                                                        <SelectItem key={site._id} value={site._id} className="text-sm">
                                                            {site.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select> */}
                                            <Select
                                                value={getFieldProps("siteId").value}
                                                onValueChange={handleSiteChange}
                                                disabled={shouldDisableFields}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("shifting.select_site")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {siteData && siteData.length > 0 ? (
                                                        siteData.map((site: any) => (
                                                            <SelectItem key={site._id} value={site._id} className="text-sm">
                                                                {site.name}
                                                            </SelectItem>
                                                        ))
                                                    ) : (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            {isFetching ? t("common.loading") : t("common.no_sites_found")}
                                                        </div>
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage name="siteId" component="p" className="text-red-600 text-sm mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="shiftId" className="block text-sm font-medium mb-1">
                                                {t("shifting.shifting")}
                                            </label>

                                            {/* <Select
                                                value={getFieldProps("shiftId").value}
                                                onValueChange={(value) => setFieldValue("shiftId", value)}
                                                disabled={shouldDisableFields || !selectedSiteId || shiftIsFetching}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("scheduling.select_shift")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {shiftingData?.map((shift: any) => {
                                                        const start = moment(shift.startTime, "HH:mm").format("hh:mm A");
                                                        const end = moment(shift.endTime, "HH:mm").format("hh:mm A");

                                                        return (
                                                            <SelectItem key={shift._id} value={shift._id}>
                                                                {shift.shiftName} ({start} - {end})
                                                            </SelectItem>
                                                        );
                                                    })}
                                                </SelectContent>
                                            </Select> */}
                                            <Select
                                                value={getFieldProps("shiftId").value}
                                                onValueChange={(value) => setFieldValue("shiftId", value)}
                                                disabled={shouldDisableFields || !selectedSiteId || shiftIsFetching}
                                            >
                                                <SelectTrigger className="input-class h-10 text-sm">
                                                    <SelectValue placeholder={t("scheduling.select_shift")} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {!selectedSiteId ? (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            {t("common.select_site_first")}
                                                        </div>
                                                    ) : shiftingData && shiftingData.length > 0 ? (
                                                        shiftingData.map((shift: any) => {
                                                            const start = moment(shift.startTime, "HH:mm").format("hh:mm A");
                                                            const end = moment(shift.endTime, "HH:mm").format("hh:mm A");

                                                            return (
                                                                <SelectItem key={shift._id} value={shift._id}>
                                                                    {shift.shiftName} ({start} - {end})
                                                                </SelectItem>
                                                            );
                                                        })
                                                    ) : (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            {shiftIsFetching ? t("common.loading") : t("common.no_shifts_found")}
                                                        </div>
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage name="shiftId" component="p" className="text-red-600 text-sm mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="instructions" className="block text-sm font-medium mb-1">
                                                {t("scheduling.instructions")}
                                            </label>

                                            <MultiSelect
                                                options={instructionsData || []}
                                                value={getFieldProps("instructions").value || []}
                                                onChange={(value) => setFieldValue("instructions", value)}
                                                // placeholder={t("scheduling.select_instruction")}
                                                placeholder={!selectedSiteId ? t("common.select_site_first") :
                                                    instructionFetching ? t("common.loading") :
                                                        (!instructionsData || instructionsData.length === 0) ? t("common.no_instructions_found") :
                                                            t("scheduling.select_instruction")}
                                                disabled={!selectedSiteId || instructionFetching}
                                                className="input-class"
                                            />
                                            <ErrorMessage name="instructions" component="p" className="text-red-600 text-sm mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="fromDate" className="block text-sm font-medium mb-1">
                                                {t("scheduling.from_date")}
                                            </label>
                                            <InputIcon
                                                type="date"
                                                {...getFieldProps("fromDate")}
                                                className="input-class h-10 text-sm"
                                                min={todayDate}
                                                disabled={shouldDisableFields}
                                                prefixIcon={<Calendar className="text-primary" />}
                                            />
                                            <ErrorMessage name="fromDate" component="p" className="text-red-600 text-sm mt-1" />
                                        </div>

                                        <div>
                                            <label htmlFor="toDate" className="block text-sm font-medium mb-1">
                                                {t("scheduling.to_date")}
                                            </label>
                                            <InputIcon
                                                type="date"
                                                {...getFieldProps("toDate")}
                                                className="input-class h-10 text-sm"
                                                min={todayDate}
                                                disabled={shouldDisableFields}
                                                prefixIcon={<Calendar className="text-primary" />}
                                            />
                                            <ErrorMessage name="toDate" component="p" className="text-red-600 text-sm mt-1" />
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