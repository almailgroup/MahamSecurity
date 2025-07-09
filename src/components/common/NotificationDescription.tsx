import { NotificationType, UserType } from "@/actions/clientCommon";
import moment from "moment";
import { FC } from "react";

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
  4: "Closed",
};

interface NotificationDescriptionProps {
  notification?: any;
  userType: UserType
}

const NotificationDescription: FC<NotificationDescriptionProps> = ({
  notification,
  userType
}) => {
  const getDescription = () => {
    if (!notification) return "";
    const senderName = notification?.sender?.name || "Someone";
    const taskTitle = notification?.scheduledTask?.task?.title || "Unnamed Task";
    const taskDescription = notification?.scheduledTask?.task?.description || "Unnamed Task";
    const guardName = notification?.scheduledTask?.guard?.name || notification?.leaves?.guard?.name || "Unknown";
    const message = notification?.message || "";

    switch (notification.notificationType) {
      case NotificationType.SOS_NOTIFICATION: {
        const address = notification.address?.fullAddress || "Unknown location";
        return `SOS Alert from ${senderName}: "${message}" — Please respond immediately at ${address}.`
      }

      case NotificationType.TASK_SCHEDULED: {
        const schedulingDate = moment(notification?.scheduledTask?.startDate).format('DD-MM-YYYY')
        return `${senderName} has assigned the task "${taskTitle}" to ${guardName} — ${taskDescription} on ${schedulingDate}.`
      }

      case NotificationType.TASK_STATUS_UPDATE: {
        const statusCode = notification?.taskStatus || notification?.scheduledTask?.status;
        const statusText = taskStatusMap[statusCode] || "Updated";
        return `Task '${taskTitle}' updated to ${statusText} by ${guardName}`;
      }

      case NotificationType.LEAVE_APPLIED: {
        const totalDays = notification?.leaves?.totalDays || 0;
        if (userType === UserType.SITES) {
          return `${senderName} has submitted a leave request for ${totalDays} days.`
        } else {
          return `${senderName} has submitted a leave request for ${totalDays} days. Please review the request and take appropriate action.`
        }
      }

      case NotificationType.APPROVE_LEAVE: {
        return `${guardName || "A guard"}'s leave has been approved by ${notification?.leaves?.approvedBy?.name}.`;
      }

      case NotificationType.REJECT_LEAVE: {
        return `${guardName || "A guard"}'s leave has been Rejected by ${notification?.leaves?.approvedBy?.name}.`;
      }

      case NotificationType.SCHEDULING_CREATED: {
        const sched = notification?.schedulings;
        const fromDate = sched?.fromDate ? moment(sched.fromDate).format("DD MMM YYYY") : "";
        const toDate = sched?.toDate ? moment(sched.toDate).format("DD MMM YYYY") : "";
        return `A new scheduling has been assigned to ${sched?.guard?.name} from ${fromDate} to ${toDate}.`;
      }

      case NotificationType.COMPLAIN: {
        return `${senderName} raised a complaint titled "${notification?.complains?.subject}". Please review it.`;
      }

      case NotificationType.COMPLAIN_STATUS_UPDATE: {
        const statusCode = notification?.complainStatus || notification?.complains?.status;
        const statusText = complainStatusMap[statusCode] || "Pending";
        return `Complaint "${notification?.complains?.subject}" has been marked as "${statusText}" by ${senderName}.`;
      }

      case NotificationType.SUPPORT_TICKET_CREATED: {
        return `A new support ticket has been created by ${senderName}: "${notification?.supportTicketDetails?.subject}". Please review.`
      }

      case NotificationType.SUPPORT_TICKET_CLOSED: {
        return `Support ticket "${notification?.supportTicketDetails?.subject}" from ${senderName} has been closed.`
      }

      case NotificationType.LEAVE_APPLIED_ON_BEHALF: {
        const totalDays = notification?.leaves?.totalDays || 0;
        const appliedForName = notification?.leaves?.guard?.name || "a user";
        const isSiteUser = userType === UserType.SITES;

        const title = isSiteUser
          ? "New Leave Request Received (On Behalf)"
          : "Leave Assigned on Your Behalf";

        const body = isSiteUser
          ? `${senderName} has submitted a leave request for ${appliedForName} (on behalf) for ${totalDays} day(s).`
          : `${senderName} has applied leave on behalf of ${appliedForName} for ${totalDays} day(s).`;

        return `${title}: ${body}`;
      }


      default:
        return "";
    }
  };

  return <>{getDescription()}</>;
};

export default NotificationDescription;
