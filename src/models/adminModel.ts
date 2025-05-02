// import mongoose, { model, Schema } from "mongoose";
// import AppStatic from "../utils/common/AppStatic";

// export interface AdminModelDoc {
//     name: string;
//     email: string;
//     mobile: string;
//     password: string;
//     image: string;
//     status: number;
//     isDeleted: number;
//     google2faSecret: string;
//     google2faStatus: number;
//     hasSubAdmin: number;
//     roleId: String;
//     walletBalance:number,
// }

// const adminModelSchema = new Schema<AdminModelDoc>({
//     // name: { type: String },
//     // email: { type: String, trim: true, lowercase: true },
//     // mobile: { type: String },
//     // password: { type: String },
//     // image: { type: String, default: null },
//     // walletBalance:{type:Number,default:0},
//     // status: { type: Number, default: 1, comment: '1 -> Active | 2 -> In-Active' },
//     // isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
//     // google2faSecret: { type: String, default: null },
//     // google2faStatus: { type: Number, default: 0, comment: '1 -> Active | 2 -> In-Active' },
//     // hasSubAdmin: { type: Number, default: 0, comment: '0 -> Super-Admin | 1 -> Sub-Admin' },
//     // roleId: {
//     //     type: mongoose.Types.ObjectId,
//     //     ref: AppStatic.modelConstants.RoleModel,
//     //     default: null
//     // },
// }, { timestamps: true })

// export const Admin = model<AdminModelDoc>(AppStatic.modelConstants.AdminModel, adminModelSchema)