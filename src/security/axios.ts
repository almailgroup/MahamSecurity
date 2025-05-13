import { cookieName } from "@/i18n/settings";
import axios from "axios";
import Security from "./Security";
const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

const BASE_URL_NODE = BASE_URL + '/user';

const axiosPrivate = axios.create({
  baseURL: BASE_URL_NODE,
  headers: { "Content-Type": "application/json", "env": "test" },
  withCredentials: true,
});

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
  login: path(BASE_URL_NODE, "/auth/login"),
  logout: path(BASE_URL_NODE, "/auth/log-out"),
  generateGoogle2faLogin: path(BASE_URL_NODE, "/auth/generate-google-2fa"),
  google2faCheck: path(BASE_URL_NODE, "/auth/google-2fa-check"),
  google2faCheckLoginTime: path(BASE_URL_NODE, "/auth/google2fa-login"),
  changePassword: path(BASE_URL_NODE, "/auth/change-password"),
  profile: path(BASE_URL_NODE, "/get-profile"),
  updateProfile: path(BASE_URL_NODE, "/update-personal-profile"),
  forgotPassword: path(BASE_URL_NODE, "/auth/forgot-password"),
  verifyOtp: path(BASE_URL_NODE, "/auth/verify-otp"),
  resetPassword: path(BASE_URL_NODE, "/auth/reset-password"),
  resendOtp: path(BASE_URL_NODE, "/auth/resend-otp"),
  sendOtpForOldCredential: path(BASE_URL_NODE, "/send-otp-old-cred"),
  changeCredential: path(BASE_URL_NODE, "/change-credential"),
};

const ADMIN_API_URL = {
  //dashboard
  dashboardCards: path(BASE_URL_NODE, "/dashboard/cards"),
  dashboardLeftGraph: path(BASE_URL_NODE, "/dashboard/left-graph"),
  dashboardRightGraph: path(BASE_URL_NODE, "/dashboard/right-graph"),
  dashboardTransactionHistory: path(BASE_URL_NODE, "/dashboard/doctor-approval"),
  dashboardPaymentHistory: path(BASE_URL_NODE, "/transaction/list"),

  // role & permission 
  addRole: path(BASE_URL_NODE, "/role/add"),
  roleList: path(BASE_URL_NODE, "/role/list"),
  editRole: path(BASE_URL_NODE, "/role/edit"),
  updateRoleStatus: path(BASE_URL_NODE, "/role/update-status"),
  deleteRole: path(BASE_URL_NODE, "/role/delete"),

  permissionList: path(BASE_URL_NODE, "/permission/list"),
  roleDetail: path(BASE_URL_NODE, "/role/details"),

};

export { ADMIN_API_URL, AUTH_API_URL, axiosPrivate };
