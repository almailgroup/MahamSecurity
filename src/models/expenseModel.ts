import mongoose, { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";

export interface expenseModelDoc {
    title: string;
    date: Date;
    amount: number;
    attachment: string;
    notes: string;
}

const expenseModelSchema = new Schema<expenseModelDoc>({
    title: { type: String, trim: true },
    date: { type: Date },
    amount: { type: Number },
    attachment: { type: String },
    notes: { type: String },

}, { timestamps: true });

export const Expense = model<expenseModelDoc>(AppStatic.modelConstants.ExpenseModel, expenseModelSchema);
