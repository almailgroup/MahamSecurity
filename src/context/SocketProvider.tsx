"use client";
import socketio from "socket.io-client";
import React, { createContext, useEffect, useRef, useState } from "react";
import { useQueryClient } from "react-query";
import { isEmpty } from "lodash";
import { useParams, useRouter } from "next/navigation";
import { toast } from "react-toastify";
import Cookies from "js-cookie";
import { assignPermissionList } from "@/actions/roleAction";
import { cookieKeyName, forgetPawdCookieKeyName, UserType } from "@/actions/clientCommon";
import permissionProvider from "./PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";

interface SocketContextProps {
   chatClient: any;
   connected: boolean;
   notificationCount: number;
   setNotificationCount: (data: any) => void;
   notificationData: any;
   announcementData: any;   // latest announcementUpdate payload from socket
}
export const SocketContext = createContext<SocketContextProps>({
   chatClient: null,
   connected: false,
   notificationCount: 0,
   setNotificationCount: () => {},
   notificationData: {},
   announcementData: null,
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
         });

         chatClient.on("announcementUpdate", function (data: any) {
            setAnnouncementData(data);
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
            announcementData,
         }}
      >
         {children}
      </SocketContext.Provider>
   );
};

export default SocketContextProvider;
