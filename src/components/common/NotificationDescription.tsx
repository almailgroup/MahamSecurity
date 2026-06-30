"use client";

import { UserType } from "@/actions/clientCommon";
import { resolveNotificationDescription } from "@/helpers/notificationMessageHelper";
import { normalizeAppLanguage } from "@/i18n/settings";
import { FC } from "react";
import { useParams } from "next/navigation";

interface NotificationDescriptionProps {
  notification?: any;
  userType?: UserType;
}

const NotificationDescription: FC<NotificationDescriptionProps> = ({ notification, userType }) => {
  const params = useParams() as { lng: string };
  const lng = normalizeAppLanguage(params.lng);

  return (
    <span key={lng}>{resolveNotificationDescription(notification, userType, lng)}</span>
  );
};

export default NotificationDescription;
