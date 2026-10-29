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
   NotificationType.ATTENDANCE_APPROVAL_ESCALATED,
]);

const PENALTY_NOTIFICATION_TYPES = new Set([
   NotificationType.PENALTY_ISSUED,
   NotificationType.PENALTY_APPROVED,
   NotificationType.PENALTY_REJECTED,
   NotificationType.PENALTY_REVOKED,
]);

const MANUAL_ENTRY_NOTIFICATION_TYPES = new Set([
   NotificationType.MANUAL_ENTRY_REQUEST,
   NotificationType.MANUAL_ENTRY_APPROVED,
   NotificationType.MANUAL_ENTRY_REJECTED,
]);

const MISSED_SELFIE_NOTIFICATION_TYPES = new Set([
   NotificationType.SELFIE_REMINDER,
   NotificationType.SELFIE_REMINDER_WARNING,
   NotificationType.SELFIE_REMINDER_NEEDS_REVIEW,
   NotificationType.SELFIE_REMINDER_ESCALATED,
]);

const PEER_VERIFICATION_NOTIFICATION_TYPES = new Set([
   NotificationType.PEER_VERIFICATION_ASSIGNED,
   NotificationType.PEER_VERIFICATION_VERIFIED,
   NotificationType.PEER_VERIFICATION_FAILED,
]);

const LEAVE_NOTIFICATION_TYPES = new Set([
   NotificationType.LEAVE_APPLIED,
   NotificationType.LEAVE_APPLIED_ON_BEHALF,
   NotificationType.LEAVE_ESCALATED,
   NotificationType.APPROVE_LEAVE,
   NotificationType.REJECT_LEAVE,
   NotificationType.CANCEL_LEAVE,
   NotificationType.LEAVE_PENDING_REMINDER,
]);

const PROFILE_UPDATE_NOTIFICATION_TYPES = new Set([
   NotificationType.PROFILE_UPDATE_REQUESTED,
   NotificationType.PROFILE_UPDATE_APPROVED,
   NotificationType.PROFILE_UPDATE_REJECTED,
   NotificationType.PROFILE_UPDATE_ESCALATED,
]);

const ACCOUNT_DELETE_NOTIFICATION_TYPES = new Set([
   NotificationType.ACCOUNT_DELETE_REQUEST,
   NotificationType.ACCOUNT_DELETE_APPROVED,
   NotificationType.ACCOUNT_DELETE_REJECTED,
   NotificationType.ACCOUNT_DELETE_ESCALATED,
]);

const INCIDENT_REPORT_NOTIFICATION_TYPES = new Set([
   NotificationType.INCIDENT_REPORT_CREATED,
   NotificationType.INCIDENT_REPORT_SITE_RESPONSE,
   NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE,
]);

const COMPLAIN_NOTIFICATION_TYPES = new Set([
   NotificationType.COMPLAIN,
   NotificationType.COMPLAIN_STATUS_UPDATE,
   NotificationType.COMPLAIN_ESCALATED,
   NotificationType.COMPLAIN_REPLY,
   NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE,
   NotificationType.COMPLAIN_REMINDER,
   NotificationType.COMPLAIN_ASSIGNED,
]);

const TASK_NOTIFICATION_TYPES = new Set([
   NotificationType.TASK_SCHEDULED,
   NotificationType.TASK_STATUS_UPDATE,
   NotificationType.TASK_APPROVED,
   NotificationType.TASK_RESCHEDULED,
]);

const SUPPORT_TICKET_NOTIFICATION_TYPES = new Set([
   NotificationType.SUPPORT_TICKET_CREATED,
   NotificationType.SUPPORT_TICKET_REPLY,
   NotificationType.SUPPORT_TICKET_CLOSED,
   NotificationType.SUPPORT_TICKET_ASSIGNED,
   NotificationType.SUPPORT_TICKET_ESCALATED,
   NotificationType.SUPPORT_TICKET_REMINDER,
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

const shouldRefreshPeerVerification = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && PEER_VERIFICATION_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshLeaveCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && LEAVE_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshProfileUpdateCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && PROFILE_UPDATE_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshAccountDeleteCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && ACCOUNT_DELETE_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshIncidentReportCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && INCIDENT_REPORT_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshComplainCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && COMPLAIN_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshTaskCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && TASK_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshSupportTicketCounts = (payload: any) => {
   const notificationType = getNotificationTypeFromPayload(payload);
   return notificationType != null && SUPPORT_TICKET_NOTIFICATION_TYPES.has(notificationType);
};

const shouldRefreshPendingSidebarCounts = (payload: any) =>
   shouldRefreshAttendanceApprovalCounts(payload) ||
   shouldRefreshPenaltyCounts(payload) ||
   shouldRefreshManualEntryCounts(payload) ||
   shouldRefreshMissedSelfieCounts(payload) ||
   shouldRefreshPeerVerification(payload) ||
   shouldRefreshLeaveCounts(payload) ||
   shouldRefreshProfileUpdateCounts(payload) ||
   shouldRefreshAccountDeleteCounts(payload) ||
   shouldRefreshIncidentReportCounts(payload) ||
   shouldRefreshComplainCounts(payload) ||
   shouldRefreshTaskCounts(payload) ||
   shouldRefreshSupportTicketCounts(payload);

interface SocketContextProps {
   chatClient: any;
   connected: boolean;
   notificationCount: number;
   setNotificationCount: (data: any) => void;
   notificationData: any;
   announcementData: any;   // latest announcementUpdate payload from socket
   /** Sum of unread peer-chat messages for sidebar Chat badge */
   chatUnreadCount: number;
}
export const SocketContext = createContext<SocketContextProps>({
   chatClient: null,
   connected: false,
   notificationCount: 0,
   setNotificationCount: () => {},
   notificationData: {},
   announcementData: null,
   chatUnreadCount: 0,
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
   const [announcementData, setAnnouncementData] = useState<any>(null);
   const [chatUnreadCount, setChatUnreadCount] = useState(0);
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
            auth: {
               token: accessToken,
               lang: typeof params?.lng === "string" ? params.lng : "en",
            },
            extraHeaders: {
               lang: typeof params?.lng === "string" ? params.lng : "en",
            },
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
                  queryClient.invalidateQueries(["attendance-approval-tabs-pending-counts"]);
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
               if (shouldRefreshPeerVerification(data)) {
                  queryClient.invalidateQueries(["peerVerifications"]);
                  queryClient.invalidateQueries(["assignedPeerVerifications"]);
               }
               if (shouldRefreshLeaveCounts(data)) {
                  queryClient.invalidateQueries(["leave-list"]);
                  queryClient.invalidateQueries(["site-leave-list"]);
               }
               if (shouldRefreshProfileUpdateCounts(data)) {
                  queryClient.invalidateQueries(["profile-update-requests"]);
               }
               if (shouldRefreshAccountDeleteCounts(data)) {
                  queryClient.invalidateQueries(["employee-activation-request-list"]);
               }
               if (shouldRefreshIncidentReportCounts(data)) {
                  queryClient.invalidateQueries(["incident-reports-list"]);
               }
               if (shouldRefreshComplainCounts(data)) {
                  queryClient.invalidateQueries(["complain-list"]);
               }
               if (shouldRefreshTaskCounts(data)) {
                  queryClient.invalidateQueries(["task-list"]);
                  queryClient.invalidateQueries(["taskdetail-list"]);
                  queryClient.invalidateQueries(["taskdetails-list"]);
               }
               if (shouldRefreshSupportTicketCounts(data)) {
                  queryClient.invalidateQueries(["admin-ticket-list"]);
                  queryClient.invalidateQueries(["company-ticket-list"]);
                  queryClient.invalidateQueries(["guard-ticket-list"]);
                  queryClient.invalidateQueries(["site-ticket-list"]);
                  queryClient.invalidateQueries(["guard-site-ticket-list"]);
                  queryClient.invalidateQueries(["company-site-ticket-list"]);
               }
            }
         });

         chatClient.on("announcementUpdate", function (data: any) {
            setAnnouncementData(data);
         });

         chatClient.on("roleUpdated", function () {
            if (isAuthenticated && [UserType.SUB_ADMIN, UserType.COMPANY_ROLE].includes(adminData.userType)) {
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
            queryClient.invalidateQueries(["admin-ticket-list"]);
            queryClient.invalidateQueries(["company-site-ticket-list"]);
            queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
            queryClient.invalidateQueries(["todayAttendanceSummary"]);
         });
      }
   }, [connected]);

   // Peer chat unread total for sidebar Chat badge
   useEffect(() => {
      if (!chatClient || !connected) {
         setChatUnreadCount(0);
         return;
      }

      const refreshInboxUnread = () => {
         chatClient.emit("chatGetInbox", { page: 1, limit: 50 });
      };

      const onChatInbox = (payload: {
         data?: Array<{ unreadCount?: number }>;
         meta?: { unreadTotal?: number };
      }) => {
         if (typeof payload?.meta?.unreadTotal === "number") {
            setChatUnreadCount(payload.meta.unreadTotal);
            return;
         }
         const total = (payload?.data || []).reduce(
            (sum, row) => sum + (Number(row?.unreadCount) || 0),
            0
         );
         setChatUnreadCount(total);
      };

      const onInboxChanged = () => {
         refreshInboxUnread();
      };

      chatClient.on("chatInbox", onChatInbox);
      chatClient.on("chatInboxUpdated", onInboxChanged);
      chatClient.on("chatMessage", onInboxChanged);
      chatClient.on("chatReadDone", onInboxChanged);
      chatClient.on("chatCleared", onInboxChanged);
      chatClient.on("chatConversationDeleted", onInboxChanged);
      chatClient.on("chatConversationStopped", onInboxChanged);
      chatClient.on("chatConversationResumed", onInboxChanged);

      refreshInboxUnread();

      return () => {
         chatClient.off("chatInbox", onChatInbox);
         chatClient.off("chatInboxUpdated", onInboxChanged);
         chatClient.off("chatMessage", onInboxChanged);
         chatClient.off("chatReadDone", onInboxChanged);
         chatClient.off("chatCleared", onInboxChanged);
         chatClient.off("chatConversationDeleted", onInboxChanged);
         chatClient.off("chatConversationStopped", onInboxChanged);
         chatClient.off("chatConversationResumed", onInboxChanged);
      };
   }, [chatClient, connected]);

   return (
      <SocketContext.Provider
         value={{
            chatClient,
            connected,
            notificationCount,
            setNotificationCount,
            notificationData,
            announcementData,
            chatUnreadCount,
         }}
      >
         {children}
      </SocketContext.Provider>
   );
};

export default SocketContextProvider;
