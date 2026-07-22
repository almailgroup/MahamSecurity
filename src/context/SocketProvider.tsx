"use client";
import socketio from "socket.io-client";
import React, { createContext, useEffect, useRef, useState } from "react";
import { useQueryClient } from "react-query";
import { isEmpty } from "lodash";
import { useParams, useRouter } from "next/navigation";
import { toast } from "react-toastify";
import Cookies from "js-cookie";
import { assignPermissionList } from "@/actions/roleAction";
import { cookieKeyName, forgetPawdCookieKeyName, NotificationType, resolveNotificationType, UserType } from "@/actions/clientCommon";
import permissionProvider from "./PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";

const ATTENDANCE_APPROVAL_NOTIFICATION_TYPES = new Set([
   NotificationType.ATTENDANCE_APPROVAL_REQUEST,
   NotificationType.ATTENDANCE_APPROVAL_GRANTED,
   NotificationType.ATTENDANCE_APPROVAL_REJECTED,
]);

const PENALTY_NOTIFICATION_TYPES = new Set([
   NotificationType.PENALTY_ISSUED,
   NotificationType.PENALTY_APPROVED,
   NotificationType.PENALTY_REJECTED,
]);

const MANUAL_ENTRY_NOTIFICATION_TYPES = new Set([
   NotificationType.MANUAL_ENTRY_REQUEST,
   NotificationType.MANUAL_ENTRY_APPROVED,
   NotificationType.MANUAL_ENTRY_REJECTED,
]);

const MISSED_SELFIE_NOTIFICATION_TYPES = new Set([
   NotificationType.SELFIE_REMINDER,
]);

const LEAVE_NOTIFICATION_TYPES = new Set([
   NotificationType.LEAVE_APPLIED,
   NotificationType.LEAVE_APPLIED_ON_BEHALF,
   NotificationType.APPROVE_LEAVE,
   NotificationType.REJECT_LEAVE,
   NotificationType.LEAVE_PENDING_REMINDER,
]);

const getNotificationTypeFromPayload = (payload: any) =>
   resolveNotificationType(
      payload?.data?.notificationType ?? payload?.notificationType ?? payload?.data?.data?.notificationType
   );

const shouldRefreshAttendanceApprovalCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && ATTENDANCE_APPROVAL_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshPenaltyCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && PENALTY_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshManualEntryCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && MANUAL_ENTRY_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshMissedSelfieCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && MISSED_SELFIE_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshLeaveCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && LEAVE_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshPendingSidebarCounts = (payload: any) =>
   shouldRefreshAttendanceApprovalCounts(payload) ||
   shouldRefreshPenaltyCounts(payload) ||
   shouldRefreshManualEntryCounts(payload) ||
   shouldRefreshMissedSelfieCounts(payload) ||
   shouldRefreshLeaveCounts(payload);

interface SocketContextProps {
   chatClient: any;
   connected: boolean;
   notificationCount: number;
   setNotificationCount: (data: any) => void;
   notificationData: any;
}
export const SocketContext = createContext<SocketContextProps>({
   chatClient: null,
   connected: false,
   notificationCount: 0,
   setNotificationCount: () => {},
   notificationData: {},
});

const SocketContextProvider = ({ children }: any) => {
   const params = useParams() as { lng: string; webUser: string };
   const { lng, webUser } = params;
   const useStore = useAuthStore();
   const { removeAdminData, adminData, isAuthenticated } = useStore();
   const SocketURL: any = process.env.NEXT_PUBLIC_SOCKET_URL;
   const [connected, setConnected] = useState<boolean>(false);
   const [chatClient, setChatClient] = useState<any>(null);
   const [notificationCount, setNotificationCount] = useState(0);
   const [notificationData, setNotificationData] = useState({});
   const hasEffectRun = useRef(false);
   const queryClient = useQueryClient();
   const cookieName = cookieKeyName(webUser);
   const forgetPwdCookieName = forgetPawdCookieKeyName(webUser);
   const tokenCookie = Cookies.get(cookieName);
   const accessToken = tokenCookie ? JSON.parse(tokenCookie)?.accessToken : null;
   const router = useRouter();
   const { setPermissions } = permissionProvider();

   useEffect(() => {
      if (accessToken && !hasEffectRun.current) {
         hasEffectRun.current = true;
         const client: any = socketio(SocketURL, {
            auth: { token: accessToken },
            transports: ["websocket"],
            upgrade: true,
            reconnection: true,
            autoConnect: true,
            forceNew: true,
            reconnectionAttempts: 25,
            reconnectionDelay: 2000,
            reconnectionDelayMax: 5000,
         });
         setChatClient(client);
         client.on("connect", function () {
            console.log("socket connected successfully!!!!!!!!!");
            setConnected(true);
         });
         client.on("disconnect", function (reason: any) {
            setConnected(false);
            hasEffectRun.current = false;
            console.log("socket disconnected successfully!!!!!!!!!");
            if (reason === "io server disconnect") {
               client.connect();
            }
         });
         client.connect();
         return () => {
            if (chatClient) {
               chatClient.off("connect");
               chatClient.off("disconnect");
            }
         };
      }
   }, [accessToken]);

   useEffect(() => {
      if (isEmpty(accessToken) && chatClient) {
         chatClient.disconnect();
         setChatClient(null);
         setConnected(false);
      }
   }, [accessToken, chatClient]);

   useEffect(() => {
      if (connected) {
         chatClient.on("notificationCount", function (notificationCount: any) {
            if (notificationCount) setNotificationCount(notificationCount.count);
         });

         chatClient.on("notification", function (data: any) {
            setNotificationData(data);
            if (data?.type === "new" && shouldRefreshPendingSidebarCounts(data)) {
               queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
               queryClient.invalidateQueries(["todayAttendanceSummary"]);
               if (shouldRefreshAttendanceApprovalCounts(data)) {
                  queryClient.invalidateQueries(["attendance-approval-list"]);
               }
               if (shouldRefreshPenaltyCounts(data)) {
                  queryClient.invalidateQueries(["penaltiesList"]);
               }
               if (shouldRefreshManualEntryCounts(data)) {
                  queryClient.invalidateQueries(["manual-entry-list"]);
               }
               if (shouldRefreshMissedSelfieCounts(data)) {
                  queryClient.invalidateQueries(["missedSelfieReminders"]);
               }
               if (shouldRefreshLeaveCounts(data)) {
                  queryClient.invalidateQueries(["leave-list"]);
                  queryClient.invalidateQueries(["site-leave-list"]);
               }
            }
         });

         chatClient.on("roleUpdated", function () {
            if (isAuthenticated && [UserType.SUB_ADMIN, UserType.SUPERVISOR].includes(adminData.userType)) {
               (async () => {
                  const response = await assignPermissionList();
                  if (response?.data && response?.data?.length != 0) {
                     setPermissions(response?.data);
                  }
               })();
            }
         });

         chatClient.on("forceLogout", async function (message: any) {
            const reason =
               typeof message === "string"
                  ? message
                  : message?.reason || "Your account has been logged out";
            Cookies.remove(forgetPwdCookieName);
            Cookies.remove(cookieName);
            removeAdminData();
            chatClient.disconnect();
            toast.success(reason);
            router.push(`/${lng}/${webUser}/auth/login`);
         });

         chatClient.on("createTicket", (data: any) => {
            queryClient.invalidateQueries(["company-ticket-list"]);
            queryClient.invalidateQueries(["guard-ticket-list"]);
            queryClient.invalidateQueries(["site-ticket-list"]);
            queryClient.invalidateQueries(["guard-site-ticket-list"]);
         });
      }
   }, [connected]);

   return (
      <SocketContext.Provider
         value={{
            chatClient,
            connected,
            notificationCount,
            setNotificationCount,
            notificationData,
         }}
      >
         {children}
      </SocketContext.Provider>
   );
};

export default SocketContextProvider;
