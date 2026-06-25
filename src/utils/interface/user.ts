import mongoose, { Types } from "mongoose";

export interface SignInBodyPayload {
  type: number; // 1 for mobile, 2 for email
  mobile: string;
  email: string;
  password: string;
  pushToken: string;
  deviceId: string;
  loginUserType: number;
}

export interface UserPayload {
  _id: Types.ObjectId;
  email?: string;
  mobile?: string;
  name?: string;
  role?: number;
  userType?: number;
  companyId?: mongoose.ObjectId;
  google2faStatus?: number;
  roleId?: mongoose.ObjectId;
}

export interface SendMobileOtpBodyPayload {
  email: string;
}

export interface google2faCheckPayload {
  type: number; // 1 for mobile, 2 for email
  mobile: string;
  email: string;
  otp: string;
  pushToken?: string;
  deviceId?: string;
  loginUserType?: number;
}

export interface ForgotPasswordBodyPayload {
  mobile?: string;
  email?: string;
  type: number;
  loginUserType: number;
}

export interface VerifyOtpBodyPayload {
  type: number;
  verifyType: number;
  otp: number;
  token: string;
  loginUserType: number;
}

export interface ResendOtpBodyPayload {
  type: number;
  preToken: string;
  serviceType: number;
  loginUserType: number;
}

export interface ChangePasswordBodyPayload {
  password: string;
  confirmPassword: string;
  token: string;
  type: number;
  loginUserType: number;
}

export interface ChangeCredentialPayload {
  type: number;
  email?: string;
  mobile?: string;
  token: string;
}

export interface ForgetPasswordGuardPayload {
  guardId: string;
  newPassword: string;
  confirmPassword: string;
  otp?: string;
}

export interface ForgetPasswordSitePayload {
  siteId: string;
  newPassword: string;
  confirmPassword: string;
  otp?: string;
}
