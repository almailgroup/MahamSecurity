import axios from "axios";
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

// auth 
const AUTH_API_URL = {
  login: path(BASE_URL_NODE, "/auth/login"),
  logout: path(BASE_URL_NODE, "/auth/log-out"),
  google2faLogin: path(BASE_URL_NODE, "/auth/google2fa-login"),
  generateGoogle2faLogin: path(BASE_URL_NODE, "/auth/generate-google-2fa"),
  google2faCheck: path(BASE_URL_NODE, "/auth/google-2fa-check"),
  google2faCheckLoginTime: path(BASE_URL_NODE, "/auth/google2fa-login"),
  profile: path(BASE_URL_NODE, "/auth/get-profile"),
  updateProfile: path(BASE_URL_NODE, "/auth/update-profile"),
  changePassword: path(BASE_URL_NODE, "/auth/change-password"),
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
