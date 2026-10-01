"use client";
import { ReactNode, useEffect, useRef } from "react";
import { getMessaging, getToken, onMessage } from "@firebase/messaging";
import { app } from "../../firebase-config";
import BrowserDetector from "browser-dtector";
import { toast } from "react-toastify";
import { subscribeToken } from "@/actions/notificationAction";
import FingerprintJS from "@fingerprintjs/fingerprintjs";
import { isEmpty } from "lodash";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useParams } from "next/navigation";
import { UserType } from "@/actions/clientCommon";

/** Only show foreground FCM toast when it belongs to this panel's logged-in user. */
const isPayloadForCurrentUser = (payload: any, currentUserId?: string, currentUserType?: number) => {
   if (!currentUserId) return false;

   // Admin broadcast topics: company | site | guard
   const broadcastTopic = String(payload?.data?.broadcastTopic || "").trim();
   if (broadcastTopic) {
      if (broadcastTopic === "company") return currentUserType === UserType.COMPANY;
      if (broadcastTopic === "site") return currentUserType === UserType.SITE_SUPERVISOR;
      if (broadcastTopic === "guard") return currentUserType === UserType.GUARD;
      return false;
   }

   const recipientUserId = payload?.data?.userId;
   if (recipientUserId) {
      return String(recipientUserId) === String(currentUserId);
   }

   // Fallback when older payloads omit userId
   const recipientUserType = Number(payload?.data?.userType);
   if (!Number.isNaN(recipientUserType) && currentUserType != null) {
      return recipientUserType === Number(currentUserType);
   }

   return false;
};

const NotificationProvider = ({ children }: { children: ReactNode }) => {
   const useStore = useAuthStore();
   const { isAuthenticated, adminData } = useStore();
   const hasFetchedToken = useRef(false);
   const params = useParams() as { lng: string; webUser: string };
   const { webUser } = params;
   const currentUserId = adminData?._id ? String(adminData._id) : undefined;
   const currentUserType = adminData?.userType != null ? Number(adminData.userType) : undefined;

   useEffect(() => {
      if (isEmpty(adminData)) {
         hasFetchedToken.current = false;
      }
   }, [adminData]);
   useEffect(() => {
      if (!isAuthenticated || hasFetchedToken.current) return;
      hasFetchedToken.current = true;
      const registerServiceWorker = async () => {
         if ("serviceWorker" in navigator) {
            try {
               const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
               return registration;
            } catch (err) {}
         }
      };

      const requestNotificationPermission = async () => {
         if (!("Notification" in window)) {
            return false;
         }

         if (Notification.permission !== "default") {
            return Notification.permission === "granted";
         }

         return new Promise<boolean>((resolve) => {
            Notification.requestPermission().then((permission) => {
               resolve(permission === "granted");
            });
         });
      };

      const subscribePushToken = async () => {
         const messaging = getMessaging(app);
         const registration = await registerServiceWorker();
         const token = await getToken(messaging, {
            vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
            serviceWorkerRegistration: registration,
         });
         const fp = await FingerprintJS.load();
         const resultData = await fp.get();
         if (token) {
            await subscribeToken({ pushToken: token, deviceId: `${webUser.toUpperCase()}-${resultData?.visitorId}` });
         }
      };

      const showPermissionDenied = async (type: number) => {
         if (type == 0) {
            toast.error("Please enable notifications in your browser settings for better experience", {
               autoClose: 5000,
               position: "bottom-right",
               onClose: () => {
                  toast.info("Go to Site Settings > Notifications to enable", {
                     position: "bottom-right",
                  });
               },
            });
         } else if (type == 1) {
            toast.error("Please enable notifications in your browser settings for better experience", {
               autoClose: 5000,
               position: "bottom-right",
               onClose: () => {
                  toast.info(
                     "Go to Site Settings > Privacy and security > Use Google services for push messaging to enable",
                     {
                        position: "bottom-right",
                     }
                  );
               },
            });
         } else {
         }
      };

      const setupNotifications = async () => {
         try {
            const permission = Notification.permission;
            if (permission === "default") {
               const granted = await requestNotificationPermission();
               if (granted) {
                  await subscribePushToken();
                  return;
               }
               if (!granted) {
                  const fp = await FingerprintJS.load();
                  const resultData = await fp.get();
                  await subscribeToken({
                     pushToken: "",
                     deviceId: `${webUser.toUpperCase()}-${resultData?.visitorId}`,
                  });
                  return;
               }
            } else if (permission === "denied") {
               const fp = await FingerprintJS.load();
               const resultData = await fp.get();
               await showPermissionDenied(0);
               await subscribeToken({ pushToken: "", deviceId: `${webUser.toUpperCase()}-${resultData?.visitorId}` });
               return;
            }
            if (permission === "granted") {
               await subscribePushToken();
            }
         } catch (error) {
            const permission = Notification.permission;
            if (permission === "granted") {
               const browser = new BrowserDetector().parseUserAgent();
               if (browser.name === "Brave") {
                  await showPermissionDenied(1);
               } else {
                  await subscribePushToken();
               }
            }
         }
      };
      setupNotifications();
   }, [isAuthenticated, webUser]);

   // Foreground FCM: toast only on the panel whose logged-in user is the notification recipient.
   useEffect(() => {
      if (!isAuthenticated || !currentUserId) return;

      const messaging = getMessaging(app);
      const unsubscribe = onMessage(messaging, (payload: any) => {
         console.log("payload", payload);
         if (!isPayloadForCurrentUser(payload, currentUserId, currentUserType)) {
            return;
         }

         const notificationDes = payload?.notification?.body;
         if (notificationDes) {
            toast(notificationDes);
         }
      });

      return () => unsubscribe();
   }, [isAuthenticated, currentUserId, currentUserType]);

   return <>{children}</>;
};

export default NotificationProvider;
