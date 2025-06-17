'use client'
import moment from "moment"
import { FC } from "react"
import { Button } from "@/components/ui/button"
import { X } from "lucide-react"
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { formatTime } from "@/components/common/NotificationDropdown"

enum NotificationType {
    SOS_NOTIFICATION = 1,
    TASK_SCHEDULED = 2,
    TASK_STATUS_UPDATE = 3,
}

const taskStatusMap: Record<number, string> = {
    1: "Pending",
    2: "In Progress",
    3: "Completed",
    4: "Canceled",
};


interface Props {
    open: boolean;
    close: () => void;
    notificationData: any | null;
    t: (key: string) => string
}

const NotificationViewModal: FC<Props> = ({
    open,
    close,
    notificationData,
    t
}) => {
    // console.log({ notificationData });
    const statusCode = notificationData?.taskStatus || notificationData?.scheduledTask?.status;
    const statusText = taskStatusMap[statusCode] || "Updated";


    const renderSOSContent = () => (
        <>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.sender")}
                </div>
                <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.message")}
                </div>
                <div className="w-1/2">{notificationData?.message ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.address")}
                </div>
                <div className="w-1/2">
                    {notificationData?.address ? (
                        <div className="space-y-1">
                            <div>{notificationData.address.fullAddress}</div>
                            {/* <div>
                                {[
                                    notificationData.address.street,
                                    notificationData.address.city,
                                    notificationData.address.state,
                                    notificationData.address.zipCode,
                                    notificationData.address.country
                                ].filter(Boolean).join(", ")}
                            </div> */}
                        </div>
                    ) : "-"}
                </div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.createdAt")}
                </div>
                <div className="w-1/2">
                    {formatTime(notificationData?.createdAt)}{" "}<span
                    // className="text-secondary/50 dark:text-primary/50"
                    >{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                </div>
            </div>
        </>
    );

    const renderTaskScheduledContent = () => (
        <>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.sender")}
                </div>
                <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.message")}
                </div>
                <div className="w-1/2">{notificationData?.message ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.task_title")}
                </div>
                <div className="w-1/2">{notificationData?.scheduledTask?.task?.title ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.task_description")}
                </div>
                <div className="w-1/2">{notificationData?.scheduledTask?.task?.description ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.start_date")}
                </div>
                <div className="w-1/2">
                    {notificationData?.scheduledTask?.startDate ?
                        moment(notificationData.scheduledTask.startDate).format("DD-MM-YYYY HH:mm:ss") :
                        "-"}
                </div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.end_date")}
                </div>
                <div className="w-1/2">
                    {notificationData?.scheduledTask?.endDate ?
                        moment(notificationData.scheduledTask.endDate).format("DD-MM-YYYY HH:mm:ss") :
                        "-"}
                </div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.task_status")}
                </div>
                <div className="w-1/2">{statusText ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.createdAt")}
                </div>
                <div className="w-1/2">
                    {formatTime(notificationData?.createdAt)}{" "}<span
                    // className="text-secondary/50 dark:text-primary/50"
                    >{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                </div>
            </div>
        </>
    );

    const renderTaskStatusUpdateContent = () => (
        <>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.sender")}
                </div>
                <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.message")}
                </div>
                <div className="w-1/2">{notificationData?.message ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.task_title")}
                </div>
                <div className="w-1/2">{notificationData?.scheduledTask?.task?.title ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.task_description")}
                </div>
                <div className="w-1/2">{notificationData?.scheduledTask?.task?.description ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.task_status")}
                </div>
                <div className="w-1/2">{statusText ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.createdAt")}
                </div>
                <div className="w-1/2">
                    {formatTime(notificationData?.createdAt)}{" "}<span
                    // className="text-secondary/50 dark:text-primary/50"
                    >{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                </div>
            </div>
        </>
    );

    const getModalTitle = () => {
        switch (notificationData?.notificationType) {
            case NotificationType.SOS_NOTIFICATION:
                return t("notification.sos_details");
            case NotificationType.TASK_SCHEDULED:
                return t("notification.task_scheduled_details");
            case NotificationType.TASK_STATUS_UPDATE:
                return t("notification.task_status_details");
            default:
                return t("notification.details");
        }
    };

    const renderContent = () => {
        switch (notificationData?.notificationType) {
            case NotificationType.SOS_NOTIFICATION:
                return renderSOSContent();
            case NotificationType.TASK_SCHEDULED:
                return renderTaskScheduledContent();
            case NotificationType.TASK_STATUS_UPDATE:
                return renderTaskStatusUpdateContent();
            default:
                return <div>Unknown notification type</div>;
        }
    };

    return (
        <Dialog
            open={open}
            as="div"
            className="relative z-50 focus:outline-none"
            onClose={close}
        >
            <DialogBackdrop className="fixed inset-0 bg-black/60 z-[999]" />
            <div className="fixed inset-0 z-[1000] w-screen overflow-y-auto">
                <div className="fixed inset-0 flex justify-center items-start mt-10">
                    <DialogPanel
                        transition
                        className="w-full max-w-2xl rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                    >
                        <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                            <DialogTitle
                                as="h3"
                                className="text-lg font-semibold leading-none tracking-tight"
                            >
                                {getModalTitle()}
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
                                {renderContent()}
                            </div>
                        </div>
                    </DialogPanel>
                </div>
            </div>
        </Dialog>
    );
}

export default NotificationViewModal