"use client";
import socketio from "socket.io-client";
import React, { createContext, useEffect, useRef, useState } from "react";
import { authStore } from "@/context/AuthProvider";
import permissionProvider from "./PermissionProvider";
import { useRouter } from "next/navigation";
import { useQueryClient } from "react-query";

interface SocketContextProps {
    chatClient: any;
    supportTicketId: string;
    // supportTicketPendingCount: number;
    joinSupportChat: (data: any) => void;
    addSupportChatId: (data: any) => void;
    connected: boolean;
    hanldeSendMessage: (data: any) => void;
    closeTicket: (data: any) => void
}
export const SocketContext = createContext<SocketContextProps>({
    chatClient: null,
    supportTicketId: "",
    connected: false,
    // supportTicketPendingCount: 0,
    joinSupportChat: () => { },
    addSupportChatId: () => { },
    hanldeSendMessage: () => { },
    closeTicket: () => { },
});

const SocketContextProvider = ({ children }: any) => {
    const { adminData, removeAdminData } = authStore();
    const { accessToken } = authStore();
    const { setPermissions, admin, permissions } = permissionProvider();
    const SocketURL: any = process.env.NEXT_PUBLIC_COMMON_SOCKET_URL;
    const [connected, setConnected] = useState<boolean>(false);
    const [supportTicketId, setSupportTicketId] = useState<string>("");
    const [chatClient, setChatClient] = useState<any>(null);
    const [supportTicketPendingCount, setSupportTicketPendingCount] =
        useState<number>(0);
    const hasEffectRun = useRef(false);
    const route = useRouter();
    const queryClient = useQueryClient();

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
                // console.log("socket connected successfully!")
                setConnected(true);
            });
            client.on("disconnect", function (reason: any) {
                setConnected(false);
                if (reason === "io server disconnect") {
                    client.connect();
                }
            });
            client.connect();
            return () => {
                if (chatClient) {
                    // chatClient.off("permissionUpdate");
                    chatClient.off("connect");
                    chatClient.off("disconnect");
                }
            };
        }
    }, [accessToken]);

    const joinSupportChat = (ticketId: any) => {
        if (ticketId) {
            chatClient?.emit(
                "joinSupportChat",
                { ticketId: ticketId },
                function (reason: any) { },
                // console.log("join in support chat")
            );
        }
    };

    const addSupportChatId = (ticketId: any) => {
        if (ticketId) {
            setSupportTicketId(ticketId);
        }
    };

    const hanldeSendMessage = (data: string) => {
        chatClient.emit("supportSendMessage", data, function (reason: any) { });
        // console.log("this is msg from admin")
    };

    const closeTicket = (ticketId: any) => {
        if (ticketId) {
            chatClient?.emit(
                "closeTicket",
                { ticketId: ticketId },
                function (reason: any) { },
                // console.log("Ticket closed")
            );
        }
    };

    useEffect(() => {
        if (connected) {
            chatClient.on("joinSupportChat", function (reason: any) {
                if (reason.result) {
                }
            });
            chatClient.on("closeTicket", (data: any) => {
                if (data.ticketId === supportTicketId) {
                    queryClient.invalidateQueries(["ticketDetails"])
                }
            })
            chatClient.on("createTicket", (data: any) => {
                queryClient.invalidateQueries(["doctorSupportTicketList"])
                queryClient.invalidateQueries(["patientSupportTicketList"])
            })
            chatClient.on("closeToPending", (data: any) => {
                queryClient.invalidateQueries(["doctorSupportTicketList"])
                queryClient.invalidateQueries(["patientSupportTicketList"])
            })
        }
    }, [connected]);

    return (
        <SocketContext.Provider
            value={{
                chatClient,
                supportTicketId,
                joinSupportChat,
                addSupportChatId,
                hanldeSendMessage,
                connected,
                closeTicket
                // supportTicketPendingCount,
            }}
        >
            {children}
        </SocketContext.Provider>
    );
};

export default SocketContextProvider;
