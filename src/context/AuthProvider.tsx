import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";
import Cookies from "js-cookie";

interface AuthStoreProps {
  isAuthenticated: boolean;
  accessToken?: string;
  refreshToken?: string;
  adminData?: any;
  setAccessToken: (data: any) => Promise<[any, any]>;
  setAdminData: (data: any) => void;
  updateAdminData: (data: any) => void;
  removeAdminData: () => void;
  permission?: string;
  userAuthData?: any;
  updateUserAuthData: (data: any) => void;

}

const middleware_ = (f: (set: any, get: any) => AuthStoreProps) =>
  create(devtools(persist(f, { name: "security-saas-storage" })));

const authStore = middleware_((set: any, get: any) => ({

  isAuthenticated: false,
  adminData: "",
  accessToken: "",
  refreshToken: "",
  mobile: "",
  userAuthData: {
    email: "",
    mobile: "",
    emailToken: null,
    token: null,
    type: 1,
    isFirstTimeForEmail: true,
    isFirstTimeForMobile: true,
  },
  setAccessToken: (data) => set({ accessToken: data }),
  setAdminData: async (data: any) => {
    try {
      set({
        accessToken: data?.accessToken,
        refreshToken: data?.refreshToken,
        adminData: {
          id: data?.user?._id,
          userName: data?.user?.userName,
          email: data?.user?.email,
          google2faStatus: data?.user?.google2faStatus,
          mobile: data?.user?.mobile,
          profileImage: data?.user?.profileImage,
        },
        isAuthenticated: true,
      });
    } catch (error) { }
  },
  removeAdminData: async () => {
    try {
      set({
        accessToken: "",
        refreshToken: "",
        adminData: "",
        isAuthenticated: false,
      });
      Cookies.remove("access_token");
    } catch (error) { }
  },
  updateAdminData: (data: any) => {
    set({
      adminData: {
        id: data?._id,
        userName: data?.userName,
        email: data?.email,
        google2faStatus: data?.google2faStatus,
        mobile: data?.mobile,
        profileImage: data?.profileImage,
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
        verifyType: data?.verifyType ?? null,
        type: data?.type ?? 1,
        isFirstTimeForEmail: data?.isFirstTimeForEmail ?? true,
        isFirstTimeForMobile: data?.isFirstTimeForMobile ?? true,
      },
    });
  },
  setState: set,
  getState: get,
  subscribe: (listener: any) => {
    return () => { };
  },
  destroy: () => { },
}));


export { authStore };
