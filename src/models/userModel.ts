import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export enum roleEnum {

}
export interface UserModelDoc {
    name: string;
    email: string;
    mobile: string;
    password: string;
    profileImage: string;
    isActive: number;
    isDeleted: number;
    google2faSecret: string;
    google2faStatus: number;
    hasSubAdmin: number;
    // roleId: String;
    role: number;
    lastLogin: Date;

    walletBalance: number,
}

const userModelSchema = new Schema<UserModelDoc>({
    name: { type: String },
    email: { type: String, trim: true, lowercase: true },
    mobile: { type: String },
    password: { type: String },
    profileImage: { type: String, default: null },
    isActive: { type: Number, default: 1, comment: '1 -> Active | 2 -> In-Active' },
    isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
    google2faSecret: { type: String, default: null },
    google2faStatus: { type: Number, default: 0, comment: '1 -> Active | 2 -> In-Active' },
    hasSubAdmin: { type: Number, default: 0, comment: '0 -> Super-Admin | 1 -> Sub-Admin' },
    // roleId: {
    //     type: mongoose.Types.ObjectId,
    //     ref: AppStatic.modelConstants.RoleModel,
    //     default: null
    // },
    role: {
        type: Number,
        enum: ["admin", "sub-admin", "company", "supervisor", "guard", "petrolinc", "maintenance"],
        required: true,
    },
    lastLogin: { type: Date, default: null },
    walletBalance: { type: Number, default: 0 },

}, { timestamps: true })

export const Admin = model<UserModelDoc>(AppStatic.modelConstants.UserModel, userModelSchema)