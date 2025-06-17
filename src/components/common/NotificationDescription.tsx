import { FC } from "react";

const taskStatusMap: Record<number, string> = {
  1: "Pending",
  2: "In Progress",
  3: "Completed",
  4: "Canceled",
};

interface NotificationDescriptionProps {
  notification?: any;
}

const NotificationDescription: FC<NotificationDescriptionProps> = ({
  notification,
}) => {
  const truncateText = (text: string, maxLength: number = 20) => {
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  };

  const getDescription = () => {
    if (!notification) return "";
    const senderName = notification?.sender?.name || "Someone";
    const taskTitle = notification?.scheduledTask?.task?.title || "Unnamed Task";
    const message = notification?.message || "";
    
    switch (notification.notificationType) {
      case 1: {
        const address = notification.address?.fullAddress || "Unknown location";
        return `🚨 SOS Alert raised at ${truncateText(address)}. Message: "${truncateText(message)}"`;
      }

      case 2: {
        const message = notification.message || "A new task has been scheduled.";
        return `New Task Assigned – "${truncateText(taskTitle)}"`;
      }

      case 3: {
        const statusCode = notification?.taskStatus || notification?.scheduledTask?.status;
        const statusText = taskStatusMap[statusCode] || "Updated";
        return `Task "${truncateText(taskTitle)}" has been updated to ${statusText} by ${truncateText(senderName)}.`;
      }

      default:
        return "";
    }
  };

  return <>{getDescription()}</>;
};

export default NotificationDescription;
