import { Types } from "mongoose";

export interface SignInHeaderPayload {
  language?: string;
}

export interface SignInBodyPayload {
  type: number; // 1 for mobile, 2 for email
  mobile: string;
  email: string;
  password: string;
  pushToken: string;
  deviceId: string;
}

export interface UserPayload {
  _id: Types.ObjectId;
  email?: string;
  mobile?: string;
  firstName?: string;
  lastName?: string;
  role?: number;
  language: string;
}

export interface SendMobileOtpBodyPayload {
  email: string;
}

export interface google2faCheckPayload {
  email: string;
  otp: string;
}

export interface ForgotPasswordBodyPayload {
  mobile?: string;
  email?: string;
  type: number;
}

export interface VerifyOtpBodyPayload {
  type: number;
  verifyType: number;
  otp: number;
  token: string;
}

export interface ResendOtpBodyPayload {
  type: number;
  preToken: string;
  serviceType: number;
}

export interface ChangePasswordBodyPayload {
  password: string;
  confirmPassword: string;
  token: string;
  type: number;
}

export interface ChangeCredentialPayload {
  type: number;
  email?: string;
  mobile?: string;
  token: string
}
