import { cookieName } from "@/i18n/settings";
import axios from "axios";
import Security from "./Security";
const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

const axiosPrivate = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json", "env": "test" },
  withCredentials: true,
});

axiosPrivate.interceptors.request.use(
  (config) => {
    const storedData: any = JSON.parse(localStorage.getItem("security-saas-storage") || "{}");
    // const storedData:any = localStorage.getItem('');
    const accessToken = storedData?.state?.accessToken;

    if (accessToken) {
      config.headers["Authorization"] = `Bearer ${accessToken}`;
    } else {
      console.warn("Access Token not found in localStorage");
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);


function path(root: any, sublink: any) {
  return `${root}${sublink}`;
}


// const isServer = typeof window === "undefined";

// axiosPrivate.interceptors.request.use(
//   async (config: any) => {
//     console.log("config", config);

//     let accessToken, cookieValue;

//     const { default: Cookies } = await import("js-cookie");
//     accessToken = Cookies.get("access_token");
//     cookieValue = Cookies.get(cookieName);

//     // const accessToken = Cookies.get(ACCESS_TOKEN);
//     if (accessToken && accessToken.length > 0) {
//       config.headers["authorization"] = `Bearer ${accessToken}`;
//     }
//     if (cookieValue) {
//       config.headers["cookie"] = `${cookieName}=${cookieValue}`;
//     }
//     if (config.method !== "get" && config.data && !config.data._encrypted && config.headers["Content-Type"] !== "multipart/form-data") {
//       config.headers["Accept"] = `application/json`;
//       config.data = new Security().encrypt(config.data);
//       console.log("config.data", config.data);

//       config.data._encrypted = true;
//     }

//     return config;
//   },
//   (error) => Promise.reject(error),
// );

// axiosPrivate.interceptors.response.use( 
//   function (response: any) {
//     if (response?.data?.mac !== undefined && !isServer) {
//       response.data = new Security().decrypt(response.data);
//     }
//     return response;
//   },
//   async function (error) {
//     console.log("error", error);

//     if (error?.response?.status === 401) {

//       const { default: Cookies } = await import("js-cookie");
//       Cookies.remove("access_token");
//       redirectClient("/login");
//     } else if (error?.response?.status === 451) {
//       redirectClient("/maintenance-mode");
//     } else {
//       return Promise.reject(error);
//     }
//   },
// );

// const redirectClient = (url: string) => {
//   window.location.href = url;
// };


// auth 
const AUTH_API_URL = {
  login: path(BASE_URL, "/user/auth/login"),
  logout: path(BASE_URL, "/user/auth/log-out"),
  refreshToken: path(BASE_URL, "/user/auth/refresh-token"),
  generateGoogle2faLogin: path(BASE_URL, "/user/auth/generate-google-2fa"),
  google2faCheck: path(BASE_URL, "/user/auth/google-2fa-check"),
  google2faCheckLoginTime: path(BASE_URL, "/user/auth/google2fa-login"),
  changePassword: path(BASE_URL, "/user/auth/change-password"),
  profile: path(BASE_URL, "/user/get-profile"),
  updateProfile: path(BASE_URL, "/user/update-personal-profile"),
  forgotPassword: path(BASE_URL, "/user/auth/forgot-password"),
  verifyOtp: path(BASE_URL, "/user/auth/verify-otp"),
  resetPassword: path(BASE_URL, "/user/auth/reset-password"),
  resendOtp: path(BASE_URL, "/user/auth/resend-otp"),
  sendOtpForOldCredential: path(BASE_URL, "/user/send-otp-old-cred"),
  changeCredential: path(BASE_URL, "/user/change-credential"),
};

const ADMIN_API_URL = {
  uploadFile: path(BASE_URL, "/upload-file"),
  //dashboard
  dashboardCards: path(BASE_URL, "/dashboard/cards"),
  dashboardLeftGraph: path(BASE_URL, "/dashboard/left-graph"),
  dashboardRightGraph: path(BASE_URL, "/dashboard/right-graph"),
  dashboardTransactionHistory: path(BASE_URL, "/dashboard/doctor-approval"),
  dashboardPaymentHistory: path(BASE_URL, "/transaction/list"),

  // role & permission 
  addRole: path(BASE_URL, "/role/add"),
  roleList: path(BASE_URL, "/role/list"),
  editRole: path(BASE_URL, "/role/edit"),
  updateRoleStatus: path(BASE_URL, "/role/update-status"),
  deleteRole: path(BASE_URL, "/role/delete"),

  permissionList: path(BASE_URL, "/permission/list"),
  roleDetail: path(BASE_URL, "/role/details"),

  // company Module
  companyList: path(BASE_URL, "/company/get-company"),
  addCompany: path(BASE_URL, "/company/create-company"),
  editCompany: path(BASE_URL, "/company/update-company"),
  deleteCompany: path(BASE_URL, "/company/delete-company"),

  // Package Module
  getPackage: path(BASE_URL, "/package/get-package"),

};

export { ADMIN_API_URL, AUTH_API_URL, axiosPrivate };
