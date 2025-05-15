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
    mobileToken: null,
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
          name: data?.user?.name,
          email: data?.user?.email,
          google2faStatus: data?.user?.google2faStatus,
          mobile: data?.user?.mobile,
          profileImage: data?.user?.profileImage,
          userType: data?.user?.userType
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
        name: data?.name,
        email: data?.email,
        google2faStatus: data?.google2faStatus,
        mobile: data?.mobile,
        profileImage: data?.profileImage,
        userType: data?.userType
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
  setState: set,
  getState: get,
  subscribe: (listener: any) => {
    return () => { };
  },
  destroy: () => { },
}));


export { authStore };
