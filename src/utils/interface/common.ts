import { Types } from "mongoose";

export interface RouteProps {
    method: string;
    path: string;
    handler: any;
    validation?: any;
    middleware?: any;
    isEncrypt?: boolean;
    isPublic?: boolean;
}

export interface VerifyOtpFunctionPayload {
    otp: number;
    token: string;
  }