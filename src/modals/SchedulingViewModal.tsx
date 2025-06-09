'use client'
import moment from "moment"
import { FC } from "react"
import { Button } from "@/components/ui/button"
import { X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { SchedulingPayload } from "@/actions/schedulingAction"

interface Props {
    open: boolean;
    close: () => void;
    editData: SchedulingPayload | null;
    t: (key: string) => string
}

const SchedulingViewModal: FC<Props> = ({
    open,
    close,
    editData, t
}) => {
    console.log(editData, "editData");

    const start = editData?.shift?.startTime;
    const end = editData?.shift?.endTime;
    const formattedStart = moment(start, "HH:mm").format("hh:mm A");
    const formattedEnd = moment(end, "HH:mm").format("hh:mm A");

    return (
        <Dialog
            open={open}
            as="div"
            className="relative z-20 focus:outline-none"
            onClose={close}
        >
            <DialogBackdrop className="fixed inset-0 bg-black/60" />
            <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
                <div className="fixed inset-0 flex justify-center items-start mt-10">
                    <DialogPanel
                        transition
                        className="w-full max-w-md rounded-xl shadow-lg  dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                    >
                        <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                            <DialogTitle
                                as="h3"
                                className="text-lg font-semibold leading-none tracking-tight"
                            >
                                Scheduling Details
                            </DialogTitle>
                            <Button
                                onClick={close}
                                variant={"outline"}
                                className="absolute right-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
                            >
                                <X className="h-3 w-3" />
                            </Button>
                        </div>
                        <div className="dialog-body">
                            <div className="space-y-4 px-6 py-4">
                                <div className="flex">
                                    <div className="text-sm font-medium w-1/2 text-muted">
                                        {t("guard_module.guard_name")}
                                    </div>
                                    <div className="w-1/2">{editData?.guard?.name ?? "-"}</div>
                                </div>

                                <div className="flex">
                                    <div className="text-sm font-medium w-1/2 text-muted">
                                        {t("site.site_name")}
                                    </div>
                                    <div className="w-1/2">{editData?.site?.name ?? "-"}</div>
                                </div>

                                <div className="flex">
                                    <div className="text-sm font-medium w-1/2 text-muted">
                                        {t("shifting.shift_name")}
                                    </div>
                                    <div className="w-1/2">{editData?.shift?.shiftName ?? "-"}</div>
                                </div>

                                <div className="flex">
                                    <div className="text-sm font-medium w-1/2 text-muted">
                                        {t("scheduling.instructions")}
                                    </div>
                                    <div className="w-1/2">
                                        {editData?.instructions?.length
                                            ? editData.instructions.map((item:any) => item?.title).join(", ")
                                            : "-"}
                                    </div>
                                </div>


                                <div className="flex">
                                    <div className="text-sm font-medium w-1/2 text-muted">
                                        {t("shifting.shift_time")}
                                    </div>
                                    <div className="w-1/2">
                                        {formattedStart && formattedEnd ? `${formattedStart} - ${formattedEnd}` : "-"}
                                    </div>

                                </div>

                                <div className="flex">
                                    <div className="text-sm font-medium w-1/2 text-muted">
                                        {t("scheduling.from_date")}
                                    </div>
                                    <div className="w-1/2">{editData?.fromDate ? moment(editData?.fromDate).format("DD-MM-YYYY, hh:mm A") : '-'}</div>
                                </div>

                                <div className="flex">
                                    <div className="text-sm font-medium w-1/2 text-muted">
                                        {t("scheduling.to_date")}
                                    </div>
                                    <div className="w-1/2">{editData?.toDate ? moment(editData?.toDate).format("DD-MM-YYYY, hh:mm A") : '-'}</div>
                                </div>

                            </div>
                        </div>
                    </DialogPanel>
                </div>
            </div >
        </Dialog >
    );
}

export default SchedulingViewModal