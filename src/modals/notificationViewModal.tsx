'use client'
import moment from "moment"
import { FC } from "react"
import { Button } from "@/components/ui/button"
import { X } from "lucide-react"
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { formatTime } from "@/components/common/NotificationDropdown"
import { NotificationType, UserType } from "@/actions/clientCommon"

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

    const ComplainStatusMap: Record<number, string> = {
        1: t("complaint_status.pending"),
        2: t("complaint_status.in_progress"),
        3: t("complaint_status.resolved"),
        4: t("complaint_status.closed")
    };

    const SupportTicketStatusMap: Record<number, string> = {
        0: t("support_ticket_status.close"),
        1: t("support_ticket_status.open"),
        2: t("support_ticket_status.response")
    };

    // Move these inside the component:
    const LeaveStatusMap: Record<number, string> = {
        1: t("leave_status.pending"),
        2: t("leave_status.approved"),
        3: t("leave_status.rejected"),
        4: t("leave_status.canceled"),
    };
    const LeaveDurationTypeMap: Record<number, string> = {
        1: t("leave_duration.first_half"),
        2: t("leave_duration.second_half"),
        3: t("leave_duration.full_day"),
    };
    const LeaveTypeMap: Record<number, string> = {
        1: t("leave_type.paid"),
        2: t("leave_type.unpaid"),
        3: t("leave_type.comp_offs"),
        4: t("leave_type.floater"),
    };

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
                    {formatTime(notificationData?.createdAt)}{" "}<span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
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
                        moment(notificationData.scheduledTask.startDate).format("DD-MM-YYYY") :
                        "-"}
                </div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.end_date")}
                </div>
                <div className="w-1/2">
                    {notificationData?.scheduledTask?.endDate ?
                        moment(notificationData.scheduledTask.endDate).format("DD-MM-YYYY") :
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
                    {formatTime(notificationData?.createdAt)}{" "}<span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                </div>
            </div>
        </>
    );

    const renderLeaveAppliedContent = () => (
        <>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.sender")}
                </div>
                <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.leave_type")}
                </div>
                <div className="w-1/2">{LeaveTypeMap[notificationData?.leaves?.leaveType] || "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.leave_dates")}
                </div>
                <div className="w-1/2">
                    {notificationData?.leaves?.leaveDate?.length > 0
                        ? notificationData.leaves.leaveDate.map((d: any, idx: number) => (
                            <div key={d._id || idx}
                                className="flex items-center gap-2"
                            >
                                {moment(d.date).format("DD-MM-YYYY")}<span className="ml-2">({LeaveDurationTypeMap[d.durationType] || "-"})</span>
                            </div>
                        ))
                        : "-"}
                </div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.total_days")}
                </div>
                <div className="w-1/2">{notificationData?.leaves?.totalDays ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.reason")}
                </div>
                <div className="w-1/2">{notificationData?.leaves?.reason ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.createdAt")}
                </div>
                <div className="w-1/2">
                    {formatTime(notificationData?.createdAt)}{" "}<span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                </div>
            </div>
        </>
    );

    const renderLeaveStatusUpdateContent = () => (
        <>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.sender")}
                </div>
                <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
            </div>

            {notificationData?.notificationType === NotificationType.LEAVE_APPLIED_ON_BEHALF &&
                [UserType.SITES].includes(notificationData?.userType) && (
                    <>
                        <div className="flex">
                            <div className="text-sm font-medium w-1/2 text-muted">
                                {t("notification.message")}
                            </div>
                            <div className="w-1/2">{notificationData?.message ?? "-"}</div>
                        </div>
                        <div className="flex">
                            <div className="text-sm font-medium w-1/2 text-muted">
                                {t("notification.createdAt")}
                            </div>
                            <div className="w-1/2">
                                {formatTime(notificationData?.createdAt)}{" "}
                                <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                            </div>
                        </div>
                    </>
                )}
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.leave_type")}
                </div>
                <div className="w-1/2">{LeaveTypeMap[notificationData?.leaves?.leaveType] || "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.leave_dates")}
                </div>
                <div className="w-1/2">
                    {notificationData?.leaves?.leaveDate?.length > 0
                        ? notificationData.leaves.leaveDate.map((d: any, idx: number) => (
                            <div key={d._id || idx} className="flex items-center gap-2">
                                {moment(d.date).format("DD-MM-YYYY")}
                                <span className="ml-2">
                                    ({LeaveDurationTypeMap[d.durationType] || "-"})
                                </span>
                            </div>
                        ))
                        : "-"}
                </div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.total_days")}
                </div>
                <div className="w-1/2">{notificationData?.leaves?.totalDays ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.reason")}
                </div>
                <div className="w-1/2">{notificationData?.leaves?.reason ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.status")}
                </div>
                <div className="w-1/2">{LeaveStatusMap[notificationData?.leaves?.status] || "-"}</div>
            </div>
            {notificationData?.leaves?.rejectionReason && (
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.rejection_reason")}
                    </div>
                    <div className="w-1/2">{notificationData.leaves.rejectionReason}</div>
                </div>
            )}
        </>
    );

    const renderSchedulingCreatedContent = () => (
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
                    {t("notification.from_date")}
                </div>
                <div className="w-1/2">
                    {notificationData?.schedulings?.fromDate ? moment(notificationData.schedulings.fromDate).format("DD-MM-YYYY") : "-"}
                </div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.to_date")}
                </div>
                <div className="w-1/2">
                    {notificationData?.schedulings?.toDate ? moment(notificationData.schedulings.toDate).format("DD-MM-YYYY") : "-"}
                </div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.createdAt")}
                </div>
                <div className="w-1/2">
                    {formatTime(notificationData?.createdAt)}{" "}<span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                </div>
            </div>
        </>
    );

    const renderComplainRaisedContent = () => (
        <>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.sender")}
                </div>
                <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.complaint_subject")}
                </div>
                <div className="w-1/2">{notificationData?.complains?.subject ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.complaint_description")}
                </div>
                <div className="w-1/2">{notificationData?.complains?.description ?? "-"}</div>
            </div>
            <div className="flex">
                <div className="text-sm font-medium w-1/2 text-muted">
                    {t("notification.createdAt")}
                </div>
                <div className="w-1/2">
                    {formatTime(notificationData?.createdAt)}{" "}
                    <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                </div>
            </div>
        </>
    );

    const renderComplainStatusUpdatedContent = () => {
        const statusCode = notificationData?.complainStatus || notificationData?.complains?.status;
        const statusText = ComplainStatusMap?.[statusCode] || "-";

        return (
            <>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.sender")}
                    </div>
                    <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.complaint_subject")}
                    </div>
                    <div className="w-1/2">{notificationData?.complains?.subject ?? "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.status")}
                    </div>
                    <div className="w-1/2">{statusText}</div>
                </div>
                {notificationData?.complains?.reply && (
                    <div className="flex">
                        <div className="text-sm font-medium w-1/2 text-muted">
                            {t("notification.reply")}
                        </div>
                        <div className="w-1/2">{notificationData?.complains?.reply}</div>
                    </div>
                )}
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.createdAt")}
                    </div>
                    <div className="w-1/2">
                        {formatTime(notificationData?.createdAt)}{" "}
                        <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                    </div>
                </div>
            </>
        );
    };

    const renderSupportTicketCreatedContent = () => {
        return (
            <>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.ticket_number")}
                    </div>
                    <div className="w-1/2">{notificationData?.supportTicketDetails?.ticketNo ?? "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.sender")}
                    </div>
                    <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.subject")}
                    </div>
                    <div className="w-1/2">{notificationData?.supportTicketDetails?.subject ?? "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.message")}
                    </div>
                    <div className="w-1/2">{notificationData?.supportTicketDetails?.message ?? "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.status")}
                    </div>
                    <div className="w-1/2">{SupportTicketStatusMap?.[notificationData?.supportTicketDetails?.status] || "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.createdAt")}
                    </div>
                    <div className="w-1/2">
                        {formatTime(notificationData?.createdAt)}{" "}
                        <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                    </div>
                </div>
            </>
        );
    };

    const renderSupportTicketClosedContent = () => {
        return (
            <>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.ticket_number")}
                    </div>
                    <div className="w-1/2">{notificationData?.supportTicketDetails?.ticketNo ?? "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.sender")}
                    </div>
                    <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.subject")}
                    </div>
                    <div className="w-1/2">{notificationData?.supportTicketDetails?.subject ?? "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.message")}
                    </div>
                    <div className="w-1/2">{notificationData?.supportTicketDetails?.message ?? "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.status")}
                    </div>
                    <div className="w-1/2">{SupportTicketStatusMap?.[notificationData?.supportTicketDetails?.status] || "-"}</div>
                </div>
                <div className="flex">
                    <div className="text-sm font-medium w-1/2 text-muted">
                        {t("notification.closedAt")}
                    </div>
                    <div className="w-1/2">
                        {formatTime(notificationData?.createdAt)}{" "}
                        <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                    </div>
                </div>
            </>
        );
    };

    const getModalTitle = () => {
        switch (notificationData?.notificationType) {
            case NotificationType.SOS_NOTIFICATION:
                return t("notification.sos_details");
            case NotificationType.TASK_SCHEDULED:
                return t("notification.task_scheduled_details");
            case NotificationType.TASK_STATUS_UPDATE:
                return t("notification.task_status_details");
            case NotificationType.LEAVE_APPLIED:
                return t("notification.leave_applied_details");
            case NotificationType.APPROVE_LEAVE:
                return t("notification.leave_status_update_details");
            case NotificationType.REJECT_LEAVE:
                return t("notification.leave_status_update_details");
            case NotificationType.SCHEDULING_CREATED:
                return t("notification.scheduling_created_details");
            case NotificationType.COMPLAIN:
                return t("notification.complain_raised_details");
            case NotificationType.COMPLAIN_STATUS_UPDATE:
                return t("notification.complain_status_updated_details");
            case NotificationType.SUPPORT_TICKET_CREATED:
                return t("notification.support_ticket_created_details");
            case NotificationType.SUPPORT_TICKET_CLOSED:
                return t("notification.support_ticket_closed_details");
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
            case NotificationType.LEAVE_APPLIED:
            case NotificationType.LEAVE_APPLIED_ON_BEHALF:
                return renderLeaveAppliedContent();
            case NotificationType.APPROVE_LEAVE:
                return renderLeaveStatusUpdateContent();
            case NotificationType.REJECT_LEAVE:
                return renderLeaveStatusUpdateContent();
            case NotificationType.SCHEDULING_CREATED:
                return renderSchedulingCreatedContent();
            case NotificationType.COMPLAIN:
                return renderComplainRaisedContent();
            case NotificationType.COMPLAIN_STATUS_UPDATE:
                return renderComplainStatusUpdatedContent();
            case NotificationType.SUPPORT_TICKET_CREATED:
                return renderSupportTicketCreatedContent();
            case NotificationType.SUPPORT_TICKET_CLOSED:
                return renderSupportTicketClosedContent();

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
                        className="w-full max-w-xl rounded-xl shadow-lg dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
                    >
                        <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                            <DialogTitle
                                as="h3"
                                className="text-lg font-semibold leading-none tracking-tight rtl:text-right"
                            >
                                {getModalTitle()}
                            </DialogTitle>
                            <Button
                                onClick={close}
                                variant={"outline"}
                                className="absolute end-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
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