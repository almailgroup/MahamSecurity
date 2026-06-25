"use client";
import moment from "moment";
import { FC } from "react";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { formatTime } from "@/components/common/NotificationDropdown";
import { getNotificationDescription, resolveLeaveTotalDays, resolveNotificationTypes } from "@/helpers/notificationMessageHelper";
import { normalizeAppLanguage } from "@/i18n/settings";
import { useAuthStore } from "@/hooks/useAuthStore";
import { NotificationType, UserType } from "@/actions/clientCommon";
import { useParams } from "next/navigation";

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
   t: (key: string, options?: any) => string;
}

const NotificationViewModal: FC<Props> = ({ open, close, notificationData, t }) => {
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const params = useParams() as { lng: string };
   const lng = normalizeAppLanguage(params.lng);
   const notificationType = resolveNotificationTypes(notificationData);
   const statusCode = notificationData?.taskStatus || notificationData?.scheduledTask?.status;
   const statusText = taskStatusMap[statusCode] || "Updated";

   const ComplainStatusMap: Record<number, string> = {
      1: t("complaint_status.in_progress"),
      2: t("complaint_status.resolved"),
      3: t("complaint_status.closed"),
   };

   const SupportTicketStatusMap: Record<number, string> = {
      0: t("support_ticket_status.close"),
      1: t("support_ticket_status.open"),
      2: t("support_ticket_status.response"),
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

   const getIncidentReportData = () =>
      notificationData?.incidentReports ||
      notificationData?.incidentReportDetails ||
      notificationData?.incidentReport ||
      null;

   const getIncidentReportStatusLabel = (status?: string | number) => {
      const normalized = String(status ?? "").toLowerCase();
      const statusMap: Record<string, string> = {
         pending: t("incident_report.status_pending"),
         open: t("incident_report.status_open"),
         underinvestigation: t("incident_report.status_under_investigation"),
         close: t("incident_report.status_close"),
      };

      return statusMap[normalized] || status || "-";
   };

   const renderSOSContent = () => (
      <>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
            <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.message")}</div>
            <div className="w-1/2">{notificationData?.message ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.address")}</div>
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
               ) : (
                  "-"
               )}
            </div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
            <div className="w-1/2">
               {formatTime(notificationData?.createdAt)}{" "}
               <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
            </div>
         </div>
      </>
   );

   const renderTaskScheduledContent = () => (
      <>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
            <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.task_title")}</div>
            <div className="w-1/2">{notificationData?.scheduledTask?.task?.title ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.task_description")}</div>
            <div className="w-1/2">{notificationData?.scheduledTask?.task?.description ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.start_date")}</div>
            <div className="w-1/2">
               {notificationData?.scheduledTask?.startDate
                  ? moment(notificationData.scheduledTask.startDate).format("DD-MM-YYYY")
                  : "-"}
            </div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.end_date")}</div>
            <div className="w-1/2">
               {notificationData?.scheduledTask?.endDate
                  ? moment(notificationData.scheduledTask.endDate).format("DD-MM-YYYY")
                  : "-"}
            </div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.task_status")}</div>
            <div className="w-1/2">{statusText ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
            <div className="w-1/2">
               {formatTime(notificationData?.createdAt)}{" "}
               <span
               // className="text-secondary/50 dark:text-primary/50"
               >
                  {moment(notificationData?.createdAt).format("MMMM D, YYYY")}
               </span>
            </div>
         </div>
      </>
   );

   const renderTaskStatusUpdateContent = () => (
      <>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
            <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.task_title")}</div>
            <div className="w-1/2">{notificationData?.scheduledTask?.task?.title ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.task_description")}</div>
            <div className="w-1/2">{notificationData?.scheduledTask?.task?.description ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.task_status")}</div>
            <div className="w-1/2">{statusText ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
            <div className="w-1/2">
               {formatTime(notificationData?.createdAt)}{" "}
               <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
            </div>
         </div>
      </>
   );

   const renderLeaveAppliedContent = () => (
      <>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
            <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.leave_type")}</div>
            <div className="w-1/2">{LeaveTypeMap[notificationData?.leaves?.leaveType] || "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.leave_dates")}</div>
            <div className="w-1/2">
               {notificationData?.leaves?.leaveDate?.length > 0
                  ? notificationData.leaves.leaveDate.map((d: any, idx: number) => (
                     <div key={d._id || idx} className="flex items-center gap-2">
                        {moment(d.date).format("DD-MM-YYYY")}
                        <span className="ml-2">({LeaveDurationTypeMap[d.durationType] || "-"})</span>
                     </div>
                  ))
                  : "-"}
            </div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.total_days")}</div>
            <div className="w-1/2">{resolveLeaveTotalDays(notificationData) || "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.reason")}</div>
            <div className="w-1/2">{notificationData?.leaves?.reason ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
            <div className="w-1/2">
               {formatTime(notificationData?.createdAt)}{" "}
               <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
            </div>
         </div>
      </>
   );

   const renderLeaveStatusUpdateContent = () => (
      <>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
            <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
         </div>

         {notificationType === NotificationType.LEAVE_APPLIED_ON_BEHALF &&
            [UserType.SITES].includes(notificationData?.userType) && (
               <>
                  <div className="flex">
                     <div className="text-sm font-medium w-1/2 text-muted">{t("notification.message")}</div>
                     <div className="w-1/2">{notificationData?.message ?? "-"}</div>
                  </div>
                  <div className="flex">
                     <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
                     <div className="w-1/2">
                        {formatTime(notificationData?.createdAt)}{" "}
                        <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                     </div>
                  </div>
               </>
            )}
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.leave_type")}</div>
            <div className="w-1/2">{LeaveTypeMap[notificationData?.leaves?.leaveType] || "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.leave_dates")}</div>
            <div className="w-1/2">
               {notificationData?.leaves?.leaveDate?.length > 0
                  ? notificationData.leaves.leaveDate.map((d: any, idx: number) => (
                     <div key={d._id || idx} className="flex items-center gap-2">
                        {moment(d.date).format("DD-MM-YYYY")}
                        <span className="ml-2">({LeaveDurationTypeMap[d.durationType] || "-"})</span>
                     </div>
                  ))
                  : "-"}
            </div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.total_days")}</div>
            <div className="w-1/2">{resolveLeaveTotalDays(notificationData) || "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.reason")}</div>
            <div className="w-1/2">{notificationData?.leaves?.reason ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.status")}</div>
            <div className="w-1/2">{LeaveStatusMap[notificationData?.leaves?.status] || "-"}</div>
         </div>
         {notificationData?.leaves?.rejectionReason && (
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.rejection_reason")}</div>
               <div className="w-1/2">{notificationData.leaves.rejectionReason}</div>
            </div>
         )}
      </>
   );

   const renderSchedulingCreatedContent = () => (
      <>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
            <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.message")}</div>
            <div className="w-1/2">{notificationData?.message ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.from_date")}</div>
            <div className="w-1/2">
               {notificationData?.schedulings?.fromDate
                  ? moment(notificationData.schedulings.fromDate).format("DD-MM-YYYY")
                  : "-"}
            </div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.to_date")}</div>
            <div className="w-1/2">
               {notificationData?.schedulings?.toDate
                  ? moment(notificationData.schedulings.toDate).format("DD-MM-YYYY")
                  : "-"}
            </div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
            <div className="w-1/2">
               {formatTime(notificationData?.createdAt)}{" "}
               <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
            </div>
         </div>
      </>
   );

   const renderComplainRaisedContent = () => (
      <>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
            <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.complaint_subject")}</div>
            <div className="w-1/2">{notificationData?.complains?.subject ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.complaint_description")}</div>
            <div className="w-1/2">{notificationData?.complains?.description ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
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
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
               <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.complaint_subject")}</div>
               <div className="w-1/2">{notificationData?.complains?.subject ?? "-"}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.status")}</div>
               <div className="w-1/2">{statusText}</div>
            </div>
            {notificationData?.complains?.reply && (
               <div className="flex">
                  <div className="text-sm font-medium w-1/2 text-muted">{t("notification.reply")}</div>
                  <div className="w-1/2">{notificationData?.complains?.reply}</div>
               </div>
            )}
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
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
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.ticket_number")}</div>
               <div className="w-1/2">{notificationData?.supportTicketDetails?.ticketNo ?? "-"}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
               <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.subject")}</div>
               <div className="w-1/2">{notificationData?.supportTicketDetails?.subject ?? "-"}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.message")}</div>
               <div className="w-1/2">{notificationData?.supportTicketDetails?.message ?? "-"}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.status")}</div>
               <div className="w-1/2">
                  {SupportTicketStatusMap?.[notificationData?.supportTicketDetails?.status] || "-"}
               </div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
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
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.ticket_number")}</div>
               <div className="w-1/2">{notificationData?.supportTicketDetails?.ticketNo ?? "-"}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
               <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.subject")}</div>
               <div className="w-1/2">{notificationData?.supportTicketDetails?.subject ?? "-"}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.message")}</div>
               <div className="w-1/2">{notificationData?.supportTicketDetails?.message ?? "-"}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.status")}</div>
               <div className="w-1/2">
                  {SupportTicketStatusMap?.[notificationData?.supportTicketDetails?.status] || "-"}
               </div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.closedAt")}</div>
               <div className="w-1/2">
                  {formatTime(notificationData?.createdAt)}{" "}
                  <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
               </div>
            </div>
         </>
      );
   };

   const getProfileUpdateMessage = () => {
      if (!notificationData) return "";
      const senderName = notificationData?.sender?.name || "Someone";

      switch (notificationType) {
         case NotificationType.PROFILE_UPDATE_REQUESTED: {
            if (notificationData?.senderType === UserType.GUARD) {
               return t("notification.profileUpdateRequestedGuard", { guard: senderName });
            } else if (notificationData?.senderType === UserType.SITES) {
               const guard = notificationData?.guardDetails?.name || "Guard";
               return t("notification.profileUpdateRequestedSite", { guard });
            }
            return notificationData?.message || "";
         }

          case NotificationType.PROFILE_UPDATE_ESCALATED: {
             const guard = notificationData?.guardDetails?.name || "Guard";
             return t("notification.profileUpdateEscalated", { guard });
          }

         default:
            return notificationData?.message || "";
      }
   };

   const renderAttendanceApprovalContent = () => (
      <>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
            <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.message")}</div>
            <div className="w-1/2">
               {getNotificationDescription(notificationData, adminData?.userType, lng) || "-"}
            </div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
            <div className="w-1/2">
               {formatTime(notificationData?.createdAt)}{" "}
               <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
            </div>
         </div>
      </>
   );
   const renderProfileUpdateContent = () => {
      return (
         <>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.message")}</div>
               <div className="w-1/2">{getProfileUpdateMessage() || "-"}</div>
            </div>
            {notificationData?.sender?.name && (
               <div className="flex">
                  <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
                  <div className="w-1/2">{notificationData?.sender?.name}</div>
               </div>
            )}
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
               <div className="w-1/2">
                  {formatTime(notificationData?.createdAt)}{" "}
                  <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
               </div>
            </div>
         </>
      );
   };

   const renderGenericNotificationContent = () => (
      <>
         {notificationData?.sender?.name && (
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
               <div className="w-1/2">{notificationData.sender.name}</div>
            </div>
         )}
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.message")}</div>
            <div className="w-1/2">{notificationData?.message ?? "-"}</div>
         </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
            <div className="w-1/2">
               {formatTime(notificationData?.createdAt)}{" "}
               <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
            </div>
         </div>
      </>
   );

   const renderIncidentReportContent = () => {
      const report = getIncidentReportData() || {};
      const title = report.title || report.subject || "-";
      const guardName = report.guard?.name || report.user?.name || "-";

      return (
         <>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.sender")}</div>
               <div className="w-1/2">{notificationData?.sender?.name ?? "-"}</div>
            </div>
            {report.site?.name && (
               <div className="flex">
                  <div className="text-sm font-medium w-1/2 text-muted">{t("site.site_name")}</div>
                  <div className="w-1/2">{report.site.name}</div>
               </div>
            )}
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("guard_module.guard_name")}</div>
               <div className="w-1/2">{guardName}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("incident_report.title")}</div>
               <div className="w-1/2">{title}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("shifting.description")}</div>
               <div className="w-1/2">{report.description || "-"}</div>
            </div>
            {(report.status || report.action) && (
               <div className="flex">
                  <div className="text-sm font-medium w-1/2 text-muted">{t("general_module.status")}</div>
                  <div className="w-1/2">{getIncidentReportStatusLabel(report.status || report.action)}</div>
               </div>
            )}
            {report.response && (
               <div className="flex">
                  <div className="text-sm font-medium w-1/2 text-muted">{t("incident_report.response")}</div>
                  <div className="w-1/2">{report.response}</div>
               </div>
            )}
            {notificationData?.message && (
               <div className="flex">
                  <div className="text-sm font-medium w-1/2 text-muted">{t("notification.message")}</div>
                  <div className="w-1/2">{notificationData.message}</div>
               </div>
            )}
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
               <div className="w-1/2">
                  {formatTime(notificationData?.createdAt)}{" "}
                  <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
               </div>
            </div>
         </>
      );
   };

   const getModalTitle = () => {
      if (getIncidentReportData()) {
         return t("notification.incident_report_details");
      }

      switch (notificationType) {
         case NotificationType.SOS_NOTIFICATION:
            return t("notification.sos_details");
         case NotificationType.SOS_RESPONSE:
            return t("notification.sos_response_details");
         case NotificationType.TASK_SCHEDULED:
            return t("notification.task_scheduled_details");
         case NotificationType.TASK_STATUS_UPDATE:
            return t("notification.task_status_details");
         case NotificationType.LEAVE_APPLIED:
         case NotificationType.LEAVE_APPLIED_ON_BEHALF:
            return t("notification.leave_applied_details");
         case NotificationType.APPROVE_LEAVE:
         case NotificationType.REJECT_LEAVE:
            return t("notification.leave_status_update_details");
         case NotificationType.LEAVE_PENDING_REMINDER:
            return t("notification.leave_pending_reminder_details");
         case NotificationType.LEAVE_CANCELLED:
            return t("notification.leave_cancelled_details");
         case NotificationType.SCHEDULING_CREATED:
            return t("notification.scheduling_created_details");
         case NotificationType.COMPLAIN:
            return t("notification.complain_raised_details");
         case NotificationType.COMPLAIN_STATUS_UPDATE:
         case NotificationType.COMPLAIN_ESCALATED:
         case NotificationType.COMPLAIN_REPLY:
         case NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE:
            return t("notification.complain_status_updated_details");
         case NotificationType.SUPPORT_TICKET_CREATED:
            return t("notification.support_ticket_created_details");
         case NotificationType.SUPPORT_TICKET_REPLY:
            return t("notification.support_ticket_reply_details");
         case NotificationType.SUPPORT_TICKET_CLOSED:
            return t("notification.support_ticket_closed_details");
         case NotificationType.SUPPORT_TICKET_ASSIGNED:
            return t("notification.support_ticket_assigned_details");
         case NotificationType.SUPPORT_TICKET_ESCALATED:
            return t("notification.support_ticket_escalated_details");
         case NotificationType.SUPPORT_TICKET_REMINDER:
            return t("notification.support_ticket_reminder_details");
         case NotificationType.SELFIE_REMINDER:
            return t("notification.selfie_reminder_details");
         case NotificationType.INCIDENT_REPORT_CREATED:
         case NotificationType.INCIDENT_REPORT_SITE_RESPONSE:
         case NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE:
            return t("notification.incident_report_details");
         case NotificationType.ATTENDANCE_APPROVAL_REQUEST:
            return t("notification.attendance_approval_request_details");
         case NotificationType.ATTENDANCE_APPROVAL_GRANTED:
            return t("notification.attendance_approval_granted_details");
         case NotificationType.MANUAL_ENTRY_REQUEST:
            return t("notification.manual_entry_request_details");
         case NotificationType.MANUAL_ENTRY_APPROVED:
            return t("notification.manual_entry_approved_details");
         case NotificationType.MANUAL_ENTRY_REJECTED:
            return t("notification.manual_entry_rejected_details");
         case NotificationType.PROFILE_UPDATE_REQUESTED:
            return t("notification.profile_update_requested_details");
         case NotificationType.PROFILE_UPDATE_APPROVED:
            return t("notification.profile_update_approved_details");
         case NotificationType.PROFILE_UPDATE_REJECTED:
            return t("notification.profile_update_rejected_details");
         case NotificationType.PROFILE_UPDATE_ESCALATED:
            return t("notification.profile_update_escalated_details");
         default:
            return t("notification.details");
      }
   };

   const renderContent = () => {
      if (getIncidentReportData()) {
         return renderIncidentReportContent();
      }

      switch (notificationType) {
         case NotificationType.SOS_NOTIFICATION:
            return renderSOSContent();
         case NotificationType.SOS_RESPONSE:
            return renderSOSContent();
         case NotificationType.TASK_SCHEDULED:
            return renderTaskScheduledContent();
         case NotificationType.TASK_STATUS_UPDATE:
            return renderTaskStatusUpdateContent();
         case NotificationType.LEAVE_APPLIED:
         case NotificationType.LEAVE_APPLIED_ON_BEHALF:
         case NotificationType.LEAVE_PENDING_REMINDER:
            return renderLeaveAppliedContent();
         case NotificationType.APPROVE_LEAVE:
         case NotificationType.REJECT_LEAVE:
         case NotificationType.LEAVE_CANCELLED:
            return renderLeaveStatusUpdateContent();
         case NotificationType.SCHEDULING_CREATED:
            return renderSchedulingCreatedContent();
         case NotificationType.COMPLAIN:
            return renderComplainRaisedContent();
         case NotificationType.COMPLAIN_STATUS_UPDATE:
         case NotificationType.COMPLAIN_ESCALATED:
         case NotificationType.COMPLAIN_REPLY:
         case NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE:
            return renderComplainStatusUpdatedContent();
         case NotificationType.SUPPORT_TICKET_CREATED:
         case NotificationType.SUPPORT_TICKET_ASSIGNED:
         case NotificationType.SUPPORT_TICKET_ESCALATED:
         case NotificationType.SUPPORT_TICKET_REMINDER:
         case NotificationType.SUPPORT_TICKET_REPLY:
            return renderSupportTicketCreatedContent();
         case NotificationType.SUPPORT_TICKET_CLOSED:
            return renderSupportTicketClosedContent();
         case NotificationType.SELFIE_REMINDER:
            return renderGenericNotificationContent();
         case NotificationType.INCIDENT_REPORT_CREATED:
         case NotificationType.INCIDENT_REPORT_SITE_RESPONSE:
         case NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE:
            return renderIncidentReportContent();
         case NotificationType.ATTENDANCE_APPROVAL_REQUEST:
         case NotificationType.ATTENDANCE_APPROVAL_GRANTED:
            return renderAttendanceApprovalContent();
         case NotificationType.MANUAL_ENTRY_REQUEST:
         case NotificationType.MANUAL_ENTRY_APPROVED:
         case NotificationType.MANUAL_ENTRY_REJECTED:
            return renderAttendanceApprovalContent();
         case NotificationType.PROFILE_UPDATE_REQUESTED:
         case NotificationType.PROFILE_UPDATE_APPROVED:
         case NotificationType.PROFILE_UPDATE_REJECTED:
         case NotificationType.PROFILE_UPDATE_ESCALATED:
            return renderProfileUpdateContent();

         default:
            return renderGenericNotificationContent();
      }
   };

   useHeadlessDialogEscapeClose(open, close);

   return (
      <Dialog
         open={open}
         onOpenChange={v => {
            if (!v) {
               close();
            }
         }}>
         <DialogContent>
            <DialogHeader><DialogTitle>
                  {getModalTitle()}
               </DialogTitle></DialogHeader>
            <div className="dialog-body">
               <div className="space-y-4 px-6 py-4">{renderContent()}</div>
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default NotificationViewModal;
