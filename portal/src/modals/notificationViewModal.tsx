"use client";
import moment from "moment";
import { FC, useState } from "react";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { formatTime } from "@/components/common/NotificationDropdown";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { resolveLeaveTotalDays, resolveNotificationDescription, resolveNotificationTypes } from "@/helpers/notificationMessageHelper";
import { normalizeAppLanguage } from "@/i18n/settings";
import { useAuthStore } from "@/hooks/useAuthStore";
import { NotificationType, TaskStatus, UserType } from "@/actions/clientCommon";
import { useParams } from "next/navigation";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const DETAIL_LABEL_CLASS = "text-sm font-medium w-1/2 shrink-0 pe-2 text-muted";
const DETAIL_VALUE_CLASS = "w-1/2 min-w-0 break-words [overflow-wrap:anywhere]";
const DETAIL_VALUE_SCROLL_CLASS = cn(
   DETAIL_VALUE_CLASS,
   "max-h-40 overflow-y-auto custom-scrollbar whitespace-pre-wrap"
);

const SUPPORT_TICKET_STATUS_BADGE_VARIANTS: Record<number, "lightDanger" | "lightWarning" | "lightSuccess"> = {
   0: "lightDanger",
   1: "lightWarning",
   2: "lightSuccess",
};

const taskStatusMap: Record<number, string> = {
   [TaskStatus.PENDING]: "Pending",
   [TaskStatus.IN_PROGRESS]: "In Progress",
   [TaskStatus.COMPLETED]: "Completed",
   [TaskStatus.CANCELED]: "Canceled",
   [TaskStatus.RESCHEDULED]: "Rescheduled",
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

   const renderSupportTicketStatusBadge = (status?: number | null) => {
      const label = status != null ? SupportTicketStatusMap[status] : undefined;
      if (!label) {
         return <span>-</span>;
      }
      return (
         <Badge variant={SUPPORT_TICKET_STATUS_BADGE_VARIANTS[status!] || "lightWarning"}>
            {label}
         </Badge>
      );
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

   const renderSenderRow = (overrideName?: string | null) => (
      <div className="flex min-w-0">
         <div className="text-sm font-medium w-1/2 shrink-0 pe-2 text-muted">{t("notification.sender")}</div>
         <div className="w-1/2 min-w-0">
            <TableTruncatedCell
               value={overrideName?.trim() || notificationData?.sender?.name}
            />
         </div>
      </div>
   );

   const renderNotificationMessageRow = () => {
      const text = resolveNotificationDescription(notificationData, adminData?.userType, lng);
      if (!text?.trim()) return null;

      return (
         <div className="flex min-w-0 gap-2">
            <div className={DETAIL_LABEL_CLASS}>{t("notification.message")}</div>
            <div className={DETAIL_VALUE_SCROLL_CLASS}>{text}</div>
         </div>
      );
   };

   const renderSOSContent = () => (
      <>
         {renderSenderRow()}
         {renderNotificationMessageRow()}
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
         {renderSenderRow()}
         {renderNotificationMessageRow()}
         <div className="flex min-w-0 gap-2">
            <div className={DETAIL_LABEL_CLASS}>{t("notification.task_title")}</div>
            <div className={DETAIL_VALUE_SCROLL_CLASS}>{notificationData?.scheduledTask?.task?.title ?? "-"}</div>
         </div>
         <div className="flex min-w-0 gap-2">
            <div className={DETAIL_LABEL_CLASS}>{t("notification.task_description")}</div>
            <div className={DETAIL_VALUE_SCROLL_CLASS}>
               {notificationData?.scheduledTask?.task?.description ?? "-"}
            </div>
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
         {renderSenderRow()}
         {renderNotificationMessageRow()}
         <div className="flex min-w-0 gap-2">
            <div className={DETAIL_LABEL_CLASS}>{t("notification.task_title")}</div>
            <div className={DETAIL_VALUE_SCROLL_CLASS}>{notificationData?.scheduledTask?.task?.title ?? "-"}</div>
         </div>
         <div className="flex min-w-0 gap-2">
            <div className={DETAIL_LABEL_CLASS}>{t("notification.task_description")}</div>
            <div className={DETAIL_VALUE_SCROLL_CLASS}>
               {notificationData?.scheduledTask?.task?.description ?? "-"}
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
               <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
            </div>
         </div>
      </>
   );

   const renderLeaveAppliedContent = () => {
      // For leave-applied, show the leave subject (guard/SS) — not a site approver.
      const leaveSubjectName =
         notificationData?.leaves?.userId?.name ||
         notificationData?.leaves?.guard?.name ||
         notificationData?.sender?.name;

      return (
      <>
         {renderSenderRow(leaveSubjectName)}
         {renderNotificationMessageRow()}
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
                        {formatDateInTimezone(d.date, adminData?.attendanceTimezone, "DD-MM-YYYY")}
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
            <div className="flex min-w-0 gap-2">
               <div className={DETAIL_LABEL_CLASS}>{t("notification.reason")}</div>
               <div className={DETAIL_VALUE_SCROLL_CLASS}>{notificationData?.leaves?.reason ?? "-"}</div>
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

   const renderLeaveStatusUpdateContent = () => (
      <>
         {renderSenderRow()}
         {renderNotificationMessageRow()}

         {notificationType === NotificationType.LEAVE_APPLIED_ON_BEHALF &&
            [UserType.SITE_MANAGEMENT].includes(notificationData?.userType) && (
               <div className="flex">
                  <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
                  <div className="w-1/2">
                     {formatTime(notificationData?.createdAt)}{" "}
                     <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
                  </div>
               </div>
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
                        {formatDateInTimezone(d.date, adminData?.attendanceTimezone, "DD-MM-YYYY")}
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
            <div className="flex min-w-0 gap-2">
               <div className={DETAIL_LABEL_CLASS}>{t("notification.reason")}</div>
               <div className={DETAIL_VALUE_SCROLL_CLASS}>{notificationData?.leaves?.reason ?? "-"}</div>
            </div>
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.status")}</div>
            <div className="w-1/2">{LeaveStatusMap[notificationData?.leaves?.status] || "-"}</div>
         </div>
         {notificationData?.leaves?.rejectionReason && (
               <div className="flex min-w-0 gap-2">
                  <div className={DETAIL_LABEL_CLASS}>{t("notification.rejection_reason")}</div>
                  <div className={DETAIL_VALUE_SCROLL_CLASS}>{notificationData.leaves.rejectionReason}</div>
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

   const renderSchedulingCreatedContent = () => (
      <>
         {renderSenderRow()}
         {renderNotificationMessageRow()}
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
         {renderSenderRow()}
         {renderNotificationMessageRow()}
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.complaint_subject")}</div>
            <div className="w-1/2">{notificationData?.complains?.subject ?? "-"}</div>
         </div>
            <div className="flex min-w-0 gap-2">
               <div className={DETAIL_LABEL_CLASS}>{t("notification.complaint_description")}</div>
               <div className={DETAIL_VALUE_SCROLL_CLASS}>{notificationData?.complains?.description ?? "-"}</div>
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
            {renderSenderRow()}
            {renderNotificationMessageRow()}
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.complaint_subject")}</div>
               <div className="w-1/2">{notificationData?.complains?.subject ?? "-"}</div>
            </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.status")}</div>
               <div className="w-1/2">{statusText}</div>
            </div>
            {notificationData?.complains?.reply && (
                  <div className="flex min-w-0 gap-2">
                     <div className={DETAIL_LABEL_CLASS}>{t("notification.reply")}</div>
                     <div className={DETAIL_VALUE_SCROLL_CLASS}>{notificationData?.complains?.reply}</div>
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
            {renderSenderRow()}
            {renderNotificationMessageRow()}
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.subject")}</div>
               <div className="w-1/2">{notificationData?.supportTicketDetails?.subject ?? "-"}</div>
            </div>
               <div className="flex min-w-0 gap-2">
                  <div className={DETAIL_LABEL_CLASS}>{t("notification.message")}</div>
                  <div className={DETAIL_VALUE_SCROLL_CLASS}>{notificationData?.supportTicketDetails?.message ?? "-"}</div>
               </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.status")}</div>
               <div className="w-1/2">
                  {renderSupportTicketStatusBadge(notificationData?.supportTicketDetails?.status)}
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
            {renderSenderRow()}
            {renderNotificationMessageRow()}
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.subject")}</div>
               <div className="w-1/2">{notificationData?.supportTicketDetails?.subject ?? "-"}</div>
            </div>
               <div className="flex min-w-0 gap-2">
                  <div className={DETAIL_LABEL_CLASS}>{t("notification.message")}</div>
                  <div className={DETAIL_VALUE_SCROLL_CLASS}>{notificationData?.supportTicketDetails?.message ?? "-"}</div>
               </div>
            <div className="flex">
               <div className="text-sm font-medium w-1/2 text-muted">{t("notification.status")}</div>
               <div className="w-1/2">
                  {renderSupportTicketStatusBadge(notificationData?.supportTicketDetails?.status)}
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

   const renderProfileUpdateContent = () => {
      return (
         <>
            {renderNotificationMessageRow()}
            {notificationData?.sender?.name && renderSenderRow()}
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

   const renderAttendanceApprovalContent = () => (
      <>
         {notificationData?.sender?.name && renderSenderRow()}
         {renderNotificationMessageRow()}
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
            <div className="w-1/2">
               {formatTime(notificationData?.createdAt)}{" "}
               <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
            </div>
         </div>
      </>
   );

   const renderGenericNotificationContent = () => (
      <>
         {notificationData?.sender?.name && renderSenderRow()}
         {renderNotificationMessageRow()}
         <div className="flex">
            <div className="text-sm font-medium w-1/2 text-muted">{t("notification.createdAt")}</div>
            <div className="w-1/2">
               {formatTime(notificationData?.createdAt)}{" "}
               <span>{moment(notificationData?.createdAt).format("MMMM D, YYYY")}</span>
            </div>
         </div>
      </>
   );

   const renderSelfieReminderContent = () => (
      <>
         {renderGenericNotificationContent()}
         {adminData?.userType === UserType.GUARD ? (
            <p className="text-sm text-muted-foreground pt-2">
               {t("selfie_reminder.warning_upload_with_reason") ||
                  t("selfie_reminder.warning_message")}
            </p>
         ) : null}
      </>
   );

   const renderIncidentReportContent = () => {
      const report = getIncidentReportData() || {};
      const title = report.title || report.subject || "-";

      return (
         <>
            {renderSenderRow()}
            {renderNotificationMessageRow()}
            {report.site?.name && (
               <div className="flex min-w-0">
                  <div className="text-sm font-medium w-1/2 shrink-0 pe-2 text-muted">{t("site.site_name")}</div>
                  <div className="w-1/2 min-w-0">
                     <TableTruncatedCell value={report.site.name} />
                  </div>
               </div>
            )}
            <div className="flex min-w-0">
               <div className="text-sm font-medium w-1/2 shrink-0 pe-2 text-muted">{t("guard_module.guard_name")}</div>
               <div className="w-1/2 min-w-0">
                  <TableTruncatedCell value={report.guard?.name || report.user?.name} />
               </div>
            </div>
               <div className="flex min-w-0 gap-2">
                  <div className={DETAIL_LABEL_CLASS}>{t("incident_report.title")}</div>
                  <div className={DETAIL_VALUE_SCROLL_CLASS}>{title}</div>
               </div>
               <div className="flex min-w-0 gap-2">
                  <div className={DETAIL_LABEL_CLASS}>{t("shifting.description")}</div>
                  <div className={DETAIL_VALUE_SCROLL_CLASS}>{report.description || "-"}</div>
               </div>
            {(report.status || report.action) && (
               <div className="flex">
                  <div className="text-sm font-medium w-1/2 text-muted">{t("general_module.status")}</div>
                  <div className="w-1/2">{getIncidentReportStatusLabel(report.status || report.action)}</div>
               </div>
            )}
            {report.response && (
               <div className="flex min-w-0 gap-2">
                  <div className={DETAIL_LABEL_CLASS}>{t("incident_report.response")}</div>
                  <div className={DETAIL_VALUE_SCROLL_CLASS}>{report.response}</div>
               </div>
            )}
            {renderNotificationMessageRow()}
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
         case NotificationType.TASK_APPROVED:
            return t("notification.task_approved_details");
         case NotificationType.TASK_RESCHEDULED:
            return t("notification.task_rescheduled_details");
         case NotificationType.LEAVE_APPLIED:
         case NotificationType.LEAVE_APPLIED_ON_BEHALF:
            return t("notification.leave_applied_details");
         case NotificationType.APPROVE_LEAVE:
         case NotificationType.REJECT_LEAVE:
         case NotificationType.CANCEL_LEAVE:
            return t("notification.leave_status_update_details");
         case NotificationType.LEAVE_PENDING_REMINDER:
            return t("notification.leave_pending_reminder_details");
         case NotificationType.SCHEDULING_CREATED:
            return t("notification.scheduling_created_details");
         case NotificationType.COMPLAIN:
            return t("notification.complain_raised_details");
         case NotificationType.COMPLAIN_STATUS_UPDATE:
         case NotificationType.COMPLAIN_ESCALATED:
         case NotificationType.COMPLAIN_REPLY:
         case NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE:
         case NotificationType.COMPLAIN_REMINDER:
         case NotificationType.COMPLAIN_ASSIGNED:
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
         case NotificationType.SELFIE_REMINDER_WARNING:
            return t("notification.selfie_reminder_warning_details");
         case NotificationType.SELFIE_REMINDER_NEEDS_REVIEW:
            return t("notification.selfie_reminder_needs_review_details") ||
               t("notification.selfieReminderNeedsReview") ||
               "Missed selfie needs review";
         case NotificationType.SELFIE_REMINDER_ESCALATED:
            return t("notification.selfie_reminder_escalated_details") ||
               t("notification.selfieReminderEscalated") ||
               "Missed selfie escalated";
         case NotificationType.PEER_VERIFICATION_ASSIGNED:
         case NotificationType.PEER_VERIFICATION_VERIFIED:
         case NotificationType.PEER_VERIFICATION_FAILED:
            return t("peer_verification.title");
         case NotificationType.INCIDENT_REPORT_CREATED:
         case NotificationType.INCIDENT_REPORT_SITE_RESPONSE:
         case NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE:
            return t("notification.incident_report_details");
         case NotificationType.ATTENDANCE_APPROVAL_REQUEST:
            return t("notification.attendance_approval_request_details");
         case NotificationType.ATTENDANCE_APPROVAL_GRANTED:
            return t("notification.attendance_approval_granted_details");
         case NotificationType.ATTENDANCE_APPROVAL_REJECTED:
            return t("notification.attendance_approval_rejected_details");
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
         case NotificationType.TASK_REMINDER:
            return t("notification.task_reminder_details");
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
         case NotificationType.TASK_APPROVED:
         case NotificationType.TASK_RESCHEDULED:
            return renderTaskStatusUpdateContent();
         case NotificationType.LEAVE_APPLIED:
         case NotificationType.LEAVE_APPLIED_ON_BEHALF:
         case NotificationType.LEAVE_PENDING_REMINDER:
            return renderLeaveAppliedContent();
         case NotificationType.APPROVE_LEAVE:
         case NotificationType.REJECT_LEAVE:
         case NotificationType.CANCEL_LEAVE:
            return renderLeaveStatusUpdateContent();
         case NotificationType.SCHEDULING_CREATED:
            return renderSchedulingCreatedContent();
         case NotificationType.COMPLAIN:
            return renderComplainRaisedContent();
         case NotificationType.COMPLAIN_STATUS_UPDATE:
         case NotificationType.COMPLAIN_ESCALATED:
         case NotificationType.COMPLAIN_REPLY:
         case NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE:
         case NotificationType.COMPLAIN_REMINDER:
         case NotificationType.COMPLAIN_ASSIGNED:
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
         case NotificationType.SELFIE_REMINDER_WARNING:
         case NotificationType.SELFIE_REMINDER_NEEDS_REVIEW:
         case NotificationType.SELFIE_REMINDER_ESCALATED:
            return renderSelfieReminderContent();
         case NotificationType.PEER_VERIFICATION_ASSIGNED:
         case NotificationType.PEER_VERIFICATION_VERIFIED:
         case NotificationType.PEER_VERIFICATION_FAILED:
            return renderGenericNotificationContent();
         case NotificationType.INCIDENT_REPORT_CREATED:
         case NotificationType.INCIDENT_REPORT_SITE_RESPONSE:
         case NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE:
            return renderIncidentReportContent();
         case NotificationType.ATTENDANCE_APPROVAL_REQUEST:
         case NotificationType.ATTENDANCE_APPROVAL_GRANTED:
         case NotificationType.ATTENDANCE_APPROVAL_REJECTED:
            return renderAttendanceApprovalContent();
         case NotificationType.MANUAL_ENTRY_REQUEST:
         case NotificationType.MANUAL_ENTRY_APPROVED:
         case NotificationType.MANUAL_ENTRY_REJECTED:
            return renderAttendanceApprovalContent();
         case NotificationType.PROFILE_UPDATE_REQUESTED:
         case NotificationType.PROFILE_UPDATE_APPROVED:
         case NotificationType.PROFILE_UPDATE_REJECTED:
         case NotificationType.PROFILE_UPDATE_ESCALATED:
         case NotificationType.TASK_REMINDER:
            return renderProfileUpdateContent();

         default:
            return renderGenericNotificationContent();
      }
   };

   useHeadlessDialogEscapeClose(open, close);

   return (
   <>
      <Dialog
         open={open}
         onOpenChange={v => {
            if (!v) {
               close();
            }
         }}>
         <DialogContent className="max-h-[90vh] flex flex-col overflow-hidden p-0">
            <DialogHeader>
               <DialogTitle>{getModalTitle()}</DialogTitle>
            </DialogHeader>
            <div className="dialog-body min-h-0 flex-1 overflow-y-auto custom-scrollbar">
               <div
                  className={cn(
                     "space-y-4 px-6 py-4 min-w-0",
                     "[&>div.flex]:min-w-0 [&>div.flex]:gap-2",
                     "[&>div.flex>div:last-child]:min-w-0",
                     "[&>div.flex>div:last-child]:break-words",
                     "[&>div.flex>div:last-child]:[overflow-wrap:anywhere]"
                  )}>
                  {renderContent()}
               </div>
            </div>
         </DialogContent>
      </Dialog>
   </>
   );
};

export default NotificationViewModal;
