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
  create(devtools(persist(f, { name: "i-medica-storage" })));

const authStore = middleware_((set: any, get: any) => ({
  isAuthenticated: false,
  adminData: "",
  accessToken: "",
  refreshToken: "",
  mobile: "",
  image: "",
  setAccessToken: (data) => set({ accessToken: data }),
  setAdminData: async (data: any) => {    
    try {      
      set({
        accessToken: data?.accessToken,
        refreshToken: data?.refreshToken,
        adminData: {
          id: data?._id,
          name: data?.name,
          email: data?.email,
          google2faStatus: data?.google2faStatus,
          mobile: data?.mobile,
          image: data?.image,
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
        id: data?._id,
        name: data?.name,
        email: data?.email,
        google2faStatus: data?.google2faStatus,
        mobile: data?.mobile,
        image: data?.image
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
