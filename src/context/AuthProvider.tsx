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
}

const middleware_ = (f: (set: any, get: any) => AuthStoreProps) =>
  create(devtools(persist(f, { name: "security-saas-storage" })));

const authStore = middleware_((set: any, get: any) => ({
  
  isAuthenticated: false,
  adminData: "",
  accessToken: "",
  refreshToken: "",
  mobile: "",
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
    } catch (error) {}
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
    } catch (error) {}
  },
  updateAdminData: (data: any) => {
    set({
      adminData: {
        id: data?.user?._id,
        userName: data?.user?.userName,
        email: data?.user?.email,
        google2faStatus: data?.user?.google2faStatus,
        mobile: data?.user?.mobile,
        profileImage: data?.user?.profileImage,
      },
    });
  },
  setState: set,
  getState: get,
  subscribe: (listener: any) => {
    return () => {};
  },
  destroy: () => {},
}));


export { authStore };
