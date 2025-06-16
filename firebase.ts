

import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage, Messaging, MessagePayload } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

let app: ReturnType<typeof initializeApp> | undefined;
let messaging: Messaging | undefined;

try {
  if (firebaseConfig.projectId) {
    app = initializeApp(firebaseConfig);
    messaging = getMessaging(app);
  }
} catch (error) {
}

export const requestPermissionAndToken = async (): Promise<string | null> => {
  try {
    if (!messaging) {
      const permission = await Notification.requestPermission();
      return permission === 'granted' ? 'dummy-token' : null;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      const token = await getToken(messaging);
      return token;
    }

    return null;
  } catch (error) {
    return null;
  }
};

export const onMessageListener = (messaging: Messaging, callback: (payload: MessagePayload) => void) => {
  onMessage(messaging, (payload) => {
    callback(payload);
  });
};