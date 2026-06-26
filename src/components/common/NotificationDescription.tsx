"use client";

import { NotificationType, UserType } from "@/actions/clientCommon";
import {
  getNotificationDescription,
  resolveNotificationTypes,
  translateNotification,
} from "@/helpers/notificationMessageHelper";
import { normalizeAppLanguage } from "@/i18n/settings";
import moment from "moment";
import { FC } from "react";
import { useParams } from "next/navigation";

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
  userType?: UserType;
}

const getIncidentReportData = (notification: any) =>
  notification?.incidentReports ||
  notification?.incidentReportDetails ||
  notification?.incidentReport ||
  null;

const NotificationDescription: FC<NotificationDescriptionProps> = ({ notification, userType }) => {
  const params = useParams() as { lng: string };
  const lng = normalizeAppLanguage(params.lng);

  const getDescription = () => {
    if (!notification) return "";

    const senderName = notification?.sender?.name || "Someone";
    const taskTitle = notification?.scheduledTask?.task?.title || "Unnamed Task";
    const taskDescription = notification?.scheduledTask?.task?.description || "Unnamed Task";
    const guardName = notification?.scheduledTask?.guard?.name || notification?.leaves?.guard?.name || "Unknown";
    const message = notification?.message || "";
    const notificationType = resolveNotificationTypes(notification);

    switch (notificationType) {
      case NotificationType.SOS_NOTIFICATION: {
        const address = notification.address?.fullAddress || "Unknown location";
        return translateNotification("notification.sos", { sender: senderName, message, location: address }, lng);
      }

      case NotificationType.TASK_SCHEDULED: {
        const schedulingDate = moment(notification?.scheduledTask?.startDate).format("DD-MM-YYYY");
        return translateNotification(
          "notification.taskScheduled",
          { sender: senderName, title: taskTitle, guard: guardName, description: taskDescription, date: schedulingDate },
          lng
        );
      }

      case NotificationType.TASK_STATUS_UPDATE: {
        const statusCode = notification?.taskStatus || notification?.scheduledTask?.status;
        const statusText = taskStatusMap[statusCode] || "Updated";
        return translateNotification(
          "notification.taskUpdated",
          { title: taskTitle, status: statusText, guard: guardName },
          lng
        );
      }

      case NotificationType.SCHEDULING_CREATED: {
        const sched = notification?.schedulings;
        const fromDate = sched?.fromDate ? moment(sched.fromDate).format("DD MMM YYYY") : "";
        const toDate = sched?.toDate ? moment(sched.toDate).format("DD MMM YYYY") : "";
        return translateNotification(
          "notification.scheduling",
          { guard: sched?.guard?.name || "A guard", from: fromDate, to: toDate },
          lng
        );
      }

      case NotificationType.COMPLAIN: {
        return translateNotification(
          "notification.complain",
          { sender: senderName, subject: notification?.complains?.subject || "a complaint" },
          lng
        );
      }

      case NotificationType.COMPLAIN_STATUS_UPDATE: {
        const statusCode = notification?.complainStatus || notification?.complains?.status;
        const statusText = complainStatusMap[statusCode] || "Pending";
        return translateNotification(
          "notification.complainStatus",
          { subject: notification?.complains?.subject || "", status: statusText, sender: senderName },
          lng
        );
      }

      case NotificationType.SUPPORT_TICKET_CREATED: {
        return translateNotification(
          "notification.ticketCreated",
          { sender: senderName, subject: notification?.supportTicketDetails?.subject || "" },
          lng
        );
      }

      case NotificationType.SUPPORT_TICKET_REPLY: {
        return translateNotification(
          "notification.ticketReply",
          { sender: senderName, subject: notification?.supportTicketDetails?.subject || "" },
          lng
        );
      }

      case NotificationType.SUPPORT_TICKET_CLOSED: {
        return translateNotification(
          "notification.ticketClosed",
          { sender: senderName, subject: notification?.supportTicketDetails?.subject || "" },
          lng
        );
      }

      case NotificationType.SUPPORT_TICKET_ASSIGNED: {
        return translateNotification(
          "notification.ticketAssigned",
          { sender: senderName, subject: notification?.supportTicketDetails?.subject || "" },
          lng
        );
      }

      case NotificationType.SUPPORT_TICKET_ESCALATED: {
        return translateNotification(
          "notification.ticketEscalated",
          { sender: senderName, subject: notification?.supportTicketDetails?.subject || "" },
          lng
        );
      }

      case NotificationType.SUPPORT_TICKET_REMINDER: {
        return translateNotification(
          "notification.ticketReminder",
          { sender: senderName, subject: notification?.supportTicketDetails?.subject || "" },
          lng
        );
      }

      case NotificationType.LEAVE_APPLIED_ON_BEHALF: {
        const totalDays = notification?.leaves?.totalDays || 0;
        const appliedForName = notification?.leaves?.guard?.name || "a user";
        const isSiteUser = userType === UserType.SITES;

        const titleKey = isSiteUser
          ? "notification.leaveOnBehalf.title.site"
          : "notification.leaveOnBehalf.title.guard";
        const bodyKey = isSiteUser ? "notification.leaveOnBehalf.site" : "notification.leaveOnBehalf.guard";

        const title = translateNotification(titleKey, {}, lng);
        const body = translateNotification(
          bodyKey,
          {
            sender: senderName,
            guard: appliedForName,
            days: totalDays,
          },
          lng
        );
        return `${title}: ${body}`;
      }

      case NotificationType.COMPLAIN_ESCALATED: {
        return translateNotification(
          "notification.complainEscalated",
          { sender: senderName, subject: notification?.complains?.subject || "" },
          lng
        );
      }

      case NotificationType.SELFIE_REMINDER: {
        return translateNotification("notification.selfieReminder", { sender: senderName }, lng);
      }

      case NotificationType.COMPLAIN_REPLY: {
        return translateNotification(
          "notification.complainReply",
          { sender: senderName, subject: notification?.complains?.subject || "" },
          lng
        );
      }

      case NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE: {
        const statusCode = notification?.complainStatus || notification?.complains?.status;
        const statusText = complainStatusMap[statusCode] || "Updated";
        return translateNotification(
          "notification.complainReplyAndStatus",
          { sender: senderName, subject: notification?.complains?.subject || "", status: statusText },
          lng
        );
      }

      case NotificationType.COMPLAIN_ASSIGNED: {
        return translateNotification(
          "notification.complainAssigned",
          { subject: notification?.complains?.subject || "" },
          lng
        );
      }

      case NotificationType.COMPLAIN_REMINDER: {
        return translateNotification(
          "notification.complainReminder",
          { subject: notification?.complains?.subject || "" },
          lng
        );
      }

      case NotificationType.SOS_RESPONSE: {
        const defaultText = `${senderName} replied to your SOS: ${notification?.message || ""}`;
        const translatedText = translateNotification(
          "notification.sosResponse",
          { sender: senderName, message: notification?.message || "" },
          lng
        );
        return translatedText !== "notification.sosResponse" ? translatedText : defaultText;
      }

      case NotificationType.PROFILE_UPDATE_REQUESTED: {
        if (notification?.senderType === UserType.GUARD) {
          return translateNotification("notification.profileUpdateRequestedGuard", { guard: senderName }, lng);
        }
        if (notification?.senderType === UserType.SITES) {
          const guard = notification?.guardDetails?.name || "Guard";
          return translateNotification("notification.profileUpdateRequestedSite", { guard }, lng);
        }
        return message;
      }

      case NotificationType.PROFILE_UPDATE_APPROVED:
      case NotificationType.PROFILE_UPDATE_REJECTED: {
        return notification?.message || "";
      }

      case NotificationType.PROFILE_UPDATE_ESCALATED: {
        const guard = notification?.guardDetails?.name || "Guard";
        return translateNotification("notification.profileUpdateEscalated", { guard }, lng);
      }

      case NotificationType.INCIDENT_REPORT_CREATED: {
        const report = getIncidentReportData(notification);
        return translateNotification(
          "notification.incidentReportCreated",
          { sender: senderName, title: report?.title || report?.subject || "" },
          lng
        );
      }

      case NotificationType.INCIDENT_REPORT_SITE_RESPONSE: {
        const report = getIncidentReportData(notification);
        return translateNotification(
          "notification.incidentReportSiteResponse",
          { sender: senderName, title: report?.title || report?.subject || "" },
          lng
        );
      }

      case NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE: {
        const report = getIncidentReportData(notification);
        return translateNotification(
          "notification.incidentReportCompanyResponse",
          { sender: senderName, title: report?.title || report?.subject || "" },
          lng
        );
      }

      default: {
        const translated = getNotificationDescription(notification, userType, lng);
        if (translated) return translated;

        const report = getIncidentReportData(notification);
        if (report) {
          return translateNotification(
            "notification.incidentReport",
            { sender: senderName, title: report.title || report.subject || "" },
            lng
          );
        }

        return message;
      }
    }
  };

  return <span key={lng}>{getDescription()}</span>;
};

export default NotificationDescription;
