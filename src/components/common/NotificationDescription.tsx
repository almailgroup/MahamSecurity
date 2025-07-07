import { UserType } from "@/actions/clientCommon";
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
      case 1: {
        const address = notification.address?.fullAddress || "Unknown location";
        return `SOS Alert from ${senderName}: "${message}" — Please respond immediately at ${address}.`
      }

      case 2: {
        const schedulingDate = moment(notification?.scheduledTask?.startDate).format('DD-MM-YYYY')
        return `${senderName} has assigned the task "${taskTitle}" to ${guardName} — ${taskDescription} on ${schedulingDate}.`
      }

      case 3: {
        const statusCode = notification?.taskStatus || notification?.scheduledTask?.status;
        const statusText = taskStatusMap[statusCode] || "Updated";
        return `Task '${taskTitle}' updated to ${statusText} by ${guardName}`;
      }

      case 4: {
        const totalDays = notification?.leaves?.totalDays || 0;
        if (userType === UserType.SITES) {
          return `${senderName} has submitted a leave request for ${totalDays} days.`
        } else {
          return `${senderName} has submitted a leave request for ${totalDays} days. Please review the request and take appropriate action.`
        }
      }

      case 5: {
        return `${guardName || "A guard"}'s leave has been approved by ${notification?.leaves?.approvedBy?.name}.`;
      }

      case 6: {
        return `${guardName || "A guard"}'s leave has been Rejected by ${notification?.leaves?.approvedBy?.name}.`;
      }

      case 7: {
        const sched = notification?.schedulings;
        const fromDate = sched?.fromDate ? moment(sched.fromDate).format("DD MMM YYYY") : "";
        const toDate = sched?.toDate ? moment(sched.toDate).format("DD MMM YYYY") : "";
        return `A new scheduling has been assigned to ${sched?.guard?.name} from ${fromDate} to ${toDate}.`;
      }

      case 8: {
        return `${senderName} raised a complaint titled "${notification?.complains?.subject}". Please review it.`;
      }

      case 9: {
        const statusCode = notification?.complainStatus || notification?.complains?.status;
        const statusText = complainStatusMap[statusCode] || "Pending";
        return `Complaint "${notification?.complains?.subject}" has been marked as "${statusText}" by ${senderName}.`;
      }

      default:
        return "";
    }
  };

  return <>{getDescription()}</>;
};

export default NotificationDescription;
