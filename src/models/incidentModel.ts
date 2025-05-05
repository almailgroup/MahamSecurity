import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export enum genderEnum {
    MALE = 1,
    FEMATE = 2,
    OTHER = 3,
}

export interface incidentModelDoc {
    name: string;
    clientId: mongoose.ObjectId;
    reporterInstitutionName: string;
    reporterAddress: string;
    reporterPhoneNumber: string;
    incidentDateTime: Date;
    gender: number;
    guardId: mongoose.ObjectId;
    age: number;
    phoneNumber: string;
    occupation: string;
    incidentPhotos: string[];
    incidentNo: string;
    incidentLocation: string;
    incidentOccurredPlace: string;
    incidentOccurredReason: string;
    injuryOrDamageNote: string;
    conversionWithPerson: string;
    isActive: number;
    isDeleted: number;
}

const incidentModelSchema = new Schema<incidentModelDoc>({
    name: { type: String },
    clientId: {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.UserModel,
    },
    reporterInstitutionName: { type: String },
    reporterAddress: { type: String },
    reporterPhoneNumber: { type: String },
    incidentDateTime: { type: Date },
    gender: { type: Number, enum: genderEnum },
    guardId: {
        type: mongoose.Types.ObjectId,
        ref: AppStatic.modelConstants.UserModel,
    },
    age: { type: Number },
    phoneNumber: { type: String },
    occupation: { type: String },
    incidentPhotos: [{ type: String }],
    incidentNo: { type: String },
    incidentLocation: { type: String },
    incidentOccurredPlace: { type: String },
    incidentOccurredReason: { type: String },
    injuryOrDamageNote: { type: String },
    conversionWithPerson: { type: String },
    isActive: { type: Number, default: 1, comment: '1 -> Active | 2 -> Inactive' },
    isDeleted: { type: Number, default: 0, comment: '0 -> No | 1 -> Yes' },
}, { timestamps: true });

export const Incident = model<incidentModelDoc>(AppStatic.modelConstants.IncidentModel, incidentModelSchema);
