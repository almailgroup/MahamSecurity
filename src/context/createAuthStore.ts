import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";
import { queryClient } from "@/react-query";

export interface AuthStoreProps {
    isAuthenticated: boolean;
    adminData?: any;
    accessToken: any;
    setAdminData: (data: any) => void;
    updateAdminData: (data: any) => void;
    removeAdminData: () => void;
    permission?: string;
    userAuthData?: any;
    updateUserAuthData: (data: any) => void;
}

export const createAuthStore = (storageKey: string) => {
    return create<AuthStoreProps>()(
        devtools(
            persist(
                (set, get) => ({
                    isAuthenticated: false,
                    adminData: "",
                    accessToken: "",
                    userAuthData: {
                        email: "",
                        mobile: "",
                        emailToken: null,
                        mobileToken: null,
                        token: null,
                        type: 1,
                        isFirstTimeForEmail: true,
                        isFirstTimeForMobile: true,
                    },

                    setAdminData: async (data: any) => {
                        set({
                            adminData: {
                                id: data?.user?._id,
                                _id: data?.user?._id,
                                name: data?.user?.name,
                                email: data?.user?.email,
                                google2faStatus: data?.user?.google2faStatus,
                                mobile: data?.user?.mobile,
                                profileImage: data?.user?.profileImage,
                                userType: data?.user?.userType,
                                roleId: data?.user?.roleId?._id || data?.user?.roleId,
                                attendanceTimezone: data?.user?.attendanceTimezone ?? data?.attendanceTimezone ?? "",
                                qrKey: data?.user?.qrKey ?? null,
                                qrGeneratedAt: data?.user?.qrGeneratedAt ?? null,
                            },
                            isAuthenticated: true,
                        });
                    },

                    removeAdminData: async () => {
                        queryClient.clear();
                        set({
                            accessToken: "",
                            adminData: "",
                            isAuthenticated: false,
                        });
                    },

                    updateAdminData: (data: any) => {
                        set({
                            adminData: {
                                id: data?._id,
                                _id: data?._id,
                                name: data?.name,
                                email: data?.email,
                                google2faStatus: data?.google2faStatus,
                                mobile: data?.mobile,
                                profileImage: data?.profileImage,
                                userType: data?.userType,
                                roleId: data?.roleId?._id || data?.roleId,
                                attendanceTimezone: data?.attendanceTimezone ?? data?.companyDetails?.attendanceTimezone ?? "",
                                qrKey: data?.qrKey ?? null,
                                qrGeneratedAt: data?.qrGeneratedAt ?? null,
                            },
                        });
                    },

                    updateUserAuthData: (data: any) => {
                        set({
                            userAuthData: {
                                email: data?.email ?? "",
                                mobile: data?.mobile ?? "",
                                token: data?.token ?? null,
                                emailToken: data?.emailToken ?? null,
                                mobileToken: data?.mobileToken ?? null,
                                verifyType: data?.verifyType ?? null,
                                type: data?.type ?? 1,
                                isFirstTimeForEmail: data?.isFirstTimeForEmail ?? true,
                                isFirstTimeForMobile: data?.isFirstTimeForMobile ?? true,
                            },
                        });
                    },
                }),
                { name: storageKey }
            )
        )
    );
};
