import { MessagePayload, Messaging } from 'firebase/messaging';
import { requestPermissionAndToken, onMessageListener } from './firebase';

export const isNotificationSupported = (): boolean => {
  if (!('Notification' in window)) {
    return false;
  }
  return true;
};

export const hasNotificationPermission = (): boolean => {
  return Notification.permission === 'granted';
};

export const requestNotificationPermission = async (): Promise<string | boolean | null> => {
  if (!isNotificationSupported()) return false;

  try {
    const token = await requestPermissionAndToken();
    return token;
  } catch (error) {
    return false;
  }
};

export const showNotification = async (
  title: string,
  options?: NotificationOptions
): Promise<boolean> => {
  if (!hasNotificationPermission()) {
    const granted = await requestNotificationPermission();
    if (!granted) return false;
  }

  try {
    new Notification(title, options);
    return true;
  } catch (error) {
    return false;
  }
};

export const getNotificationPermissionStatus = (): NotificationPermission => {
  return Notification.permission;
};

export const setupMessageListener = (messaging: Messaging, callback: (payload: MessagePayload) => void) => {
  try {
    onMessageListener(messaging, callback);
  } catch (error) {
  }
};