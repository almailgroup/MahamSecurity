import moment from "moment";
import { FC } from "react";

const taskStatusMap: Record<number, string> = {
  1: "Pending",
  2: "In Progress",
  3: "Completed",
  4: "Canceled",
};

const leaveStatusMap: Record<number, string> = {
  1: "Pending",
  2: "Approved",
  3: "Rejected",
};

interface NotificationDescriptionProps {
  notification?: any;
}

const NotificationDescription: FC<NotificationDescriptionProps> = ({
  notification,
}) => {
  const getDescription = () => {
    if (!notification) return "";
    const senderName = notification?.sender?.name || "Someone";
    const taskTitle = notification?.scheduledTask?.task?.title || "Unnamed Task";
    const guardName = notification?.scheduledTask?.guard?.name || notification?.leaves?.guard?.name || "Unknown";
    const message = notification?.message || "";

    switch (notification.notificationType) {
      case 1: {
        const address = notification.address?.fullAddress || "Unknown location";
        return `🚨 Guard ${senderName} sent an emergency alert at ${address}.` + (message ? ` Message: ${message}` : "")
      }

      case 2: {
        const schedulingDate = moment(notification?.scheduledTask?.task?.startDate).format('DD MMMM, HH:MM A')
        return `${senderName} has been scheduled for ${schedulingDate}. Assigned to Guard ${guardName}.`;
      }

      case 3: {
        const statusCode = notification?.taskStatus || notification?.scheduledTask?.status;
        const statusText = taskStatusMap[statusCode] || "Updated";
        return `Task '${taskTitle}' updated to ${statusText} by ${guardName}`;
      }

      case 4: {
        const totalDays = notification?.leaves?.totalDays || 0;
        const reason = notification?.leaves?.reason || "No reason provided.";
        return `${senderName} has requested leave for ${totalDays} days. Reason provided: "${reason}". Please review and take necessary action.`;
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

      default:
        return "";
    }
  };

  return <>{getDescription()}</>;
};

export default NotificationDescription;
