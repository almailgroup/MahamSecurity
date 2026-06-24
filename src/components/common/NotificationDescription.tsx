"use client";

import { NotificationType, UserType, resolveNotificationType } from "@/actions/clientCommon";
import { getNotificationDescription } from "@/helpers/notificationMessageHelper";
import moment from "moment";
import { FC } from "react";
import { useParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";

const taskStatusMap: Record<number, string> = {
  1: "Pending",
  2: "In Progress",
  3: "Completed",
  4: "Canceled",
};

const complainStatusMap: Record<number, string> = {
  1: "Pending",
  2: "In Progress",
  3: "Resolved",
  4: "Escalated",
};

interface NotificationDescriptionProps {
  notification?: any;
  userType: UserType;
}

const NotificationDescription: FC<NotificationDescriptionProps> = ({ notification, userType }) => {
  const params = useParams() as { lng: string };
  const { lng } = params;
  const { t } = useTranslation(lng, ["validations", "translation"]);

  const getDescription = () => {
    if (!notification) return "";

    const senderName = notification?.sender?.name || "Someone";
    const taskTitle = notification?.scheduledTask?.task?.title || "Unnamed Task";
    const taskDescription = notification?.scheduledTask?.task?.description || "Unnamed Task";
    const guardName = notification?.scheduledTask?.guard?.name || notification?.leaves?.guard?.name || "Unknown";
    const message = notification?.message || "";
    const notificationType = resolveNotificationType(notification.notificationType);
    const incidentReport =
      notification?.incidentReports ||
      notification?.incidentReportDetails ||
      notification?.incidentReport;

    if (incidentReport) {
      const title = incidentReport.title || incidentReport.subject || t("incident_report.title");
      return t("notification.incidentReport", {
        sender: senderName,
        title,
      });
    }

    switch (notificationType) {
      case NotificationType.SOS_NOTIFICATION: {
        const address = notification.address?.fullAddress || "Unknown location";
        return t("notification.sos", { sender: senderName, message, location: address });
      }

      case NotificationType.TASK_SCHEDULED: {
        const schedulingDate = moment(notification?.scheduledTask?.startDate).format("DD-MM-YYYY");
        return t("notification.taskScheduled", {
          sender: senderName,
          title: taskTitle,
          guard: guardName,
          description: taskDescription,
          date: schedulingDate,
        });
      }

      case NotificationType.TASK_STATUS_UPDATE: {
        const statusCode = notification?.taskStatus || notification?.scheduledTask?.status;
        const statusText = taskStatusMap[statusCode] || "Updated";
        return t("notification.taskUpdated", { title: taskTitle, status: statusText, guard: guardName });
      }

      case NotificationType.LEAVE_APPLIED: {
        const totalDays = notification?.leaves?.totalDays || 0;
        return userType === UserType.SITES
          ? t("notification.leaveApplied.site", { sender: senderName, days: totalDays })
          : t("notification.leaveApplied.guard", { sender: senderName, days: totalDays });
      }

      case NotificationType.APPROVE_LEAVE: {
        return t("notification.leaveApproved", {
          guard: guardName,
          approver: notification?.leaves?.approvedBy?.name || "someone",
        });
      }

      case NotificationType.REJECT_LEAVE: {
        return t("notification.leaveRejected", {
          guard: guardName,
          approver: notification?.leaves?.approvedBy?.name || "someone",
        });
      }

      case NotificationType.SCHEDULING_CREATED: {
        const sched = notification?.schedulings;
        const fromDate = sched?.fromDate ? moment(sched.fromDate).format("DD MMM YYYY") : "";
        const toDate = sched?.toDate ? moment(sched.toDate).format("DD MMM YYYY") : "";
        return t("notification.scheduling", {
          guard: sched?.guard?.name || "A guard",
          from: fromDate,
          to: toDate,
        });
      }

      case NotificationType.COMPLAIN: {
        return t("notification.complain", {
          sender: senderName,
          subject: notification?.complains?.subject || "a complaint",
        });
      }

      case NotificationType.COMPLAIN_STATUS_UPDATE: {
        const statusCode = notification?.complainStatus || notification?.complains?.status;
        const statusText = complainStatusMap[statusCode] || "Pending";
        return t("notification.complainStatus", {
          subject: notification?.complains?.subject || "",
          status: statusText,
          sender: senderName,
        });
      }

      case NotificationType.SUPPORT_TICKET_CREATED: {
        return t("notification.ticketCreated", {
          sender: senderName,
          subject: notification?.supportTicketDetails?.subject || "",
        });
      }

      case NotificationType.SUPPORT_TICKET_REPLY: {
        return t("notification.ticketReply", {
          sender: senderName,
          subject: notification?.supportTicketDetails?.subject || "",
        });
      }

      case NotificationType.SUPPORT_TICKET_CLOSED: {
        return t("notification.ticketClosed", {
          sender: senderName,
          subject: notification?.supportTicketDetails?.subject || "",
        });
      }

      case NotificationType.SUPPORT_TICKET_ASSIGNED: {
        return t("notification.ticketAssigned", {
          sender: senderName,
          subject: notification?.supportTicketDetails?.subject || "",
        });
      }

      case NotificationType.SUPPORT_TICKET_ESCALATED: {
        return t("notification.ticketEscalated", {
          sender: senderName,
          subject: notification?.supportTicketDetails?.subject || "",
        });
      }

      case NotificationType.SUPPORT_TICKET_REMINDER: {
        return t("notification.ticketReminder", {
          sender: senderName,
          subject: notification?.supportTicketDetails?.subject || "",
        });
      }

      case NotificationType.LEAVE_APPLIED_ON_BEHALF: {
        const totalDays = notification?.leaves?.totalDays || 0;
        const appliedForName = notification?.leaves?.guard?.name || "a user";
        const isSiteUser = userType === UserType.SITES;

        const titleKey = isSiteUser
          ? "notification.leaveOnBehalf.title.site"
          : "notification.leaveOnBehalf.title.guard";
        const bodyKey = isSiteUser ? "notification.leaveOnBehalf.site" : "notification.leaveOnBehalf.guard";

        return `${t(titleKey)}: ${t(bodyKey, {
          sender: senderName,
          guard: appliedForName,
          days: totalDays,
        })}`;
      }

      case NotificationType.COMPLAIN_ESCALATED: {
        return t("notification.complainEscalated", {
          sender: senderName,
          subject: notification?.complains?.subject || "",
        });
      }

      case NotificationType.SELFIE_REMINDER: {
        return t("notification.selfieReminder", { sender: senderName });
      }

      case NotificationType.COMPLAIN_REPLY: {
        return t("notification.complainReply", {
          sender: senderName,
          subject: notification?.complains?.subject || "",
        });
      }

      case NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE: {
        const statusCode = notification?.complainStatus || notification?.complains?.status;
        const statusText = complainStatusMap[statusCode] || "Updated";
        return t("notification.complainReplyAndStatus", {
          sender: senderName,
          subject: notification?.complains?.subject || "",
          status: statusText,
        });
      }

      case NotificationType.SOS_RESPONSE: {
        const defaultText = `${senderName} replied to your SOS: ${notification?.message || ""}`;
        const translatedText = t("notification.sosResponse", {
          sender: senderName,
          message: notification?.message || "",
        });
        return translatedText !== "notification.sosResponse" ? translatedText : defaultText;
      }

      case NotificationType.PROFILE_UPDATE_REQUESTED: {
        const senderName = notification?.sender?.name || "Someone";
        if (notification?.senderType === UserType.GUARD) {
          return t("notification.profileUpdateRequestedGuard", { guard: senderName });
        } else if (notification?.senderType === UserType.SITES) {
          const guard = notification?.guardDetails?.name || "Guard";
          return t("notification.profileUpdateRequestedSite", { guard });
        }
      }
      case NotificationType.ATTENDANCE_APPROVAL_REQUEST:
      case NotificationType.ATTENDANCE_APPROVAL_GRANTED:
      case NotificationType.MANUAL_ENTRY_REQUEST:
      case NotificationType.MANUAL_ENTRY_APPROVED:
      case NotificationType.MANUAL_ENTRY_REJECTED:
        return getNotificationDescription(notification, t, userType);

      case NotificationType.PROFILE_UPDATE_APPROVED:
      case NotificationType.PROFILE_UPDATE_REJECTED:
      case NotificationType.PROFILE_UPDATE_ESCALATED: {
        return notification?.message || "";
      }

      case NotificationType.INCIDENT_REPORT_CREATED: {
        const report =
          notification?.incidentReports ||
          notification?.incidentReportDetails ||
          notification?.incidentReport;
        return t("notification.incidentReportCreated", {
          sender: senderName,
          title: report?.title || report?.subject || "",
        });
      }

      case NotificationType.INCIDENT_REPORT_SITE_RESPONSE: {
        const report =
          notification?.incidentReports ||
          notification?.incidentReportDetails ||
          notification?.incidentReport;
        return t("notification.incidentReportSiteResponse", {
          sender: senderName,
          title: report?.title || report?.subject || "",
        });
      }

      case NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE: {
        const report =
          notification?.incidentReports ||
          notification?.incidentReportDetails ||
          notification?.incidentReport;
        return t("notification.incidentReportCompanyResponse", {
          sender: senderName,
          title: report?.title || report?.subject || "",
        });
      }
      
      case NotificationType.PROFILE_UPDATE_ESCALATED: {
        const guard = notification?.guardDetails?.name || "Guard";
        return t("notification.profileUpdateEscalated", { guard });
      }

      default:
        return message;
    }
  };

  return <>{getDescription()}</>;
};

export default NotificationDescription;
