import mongoose from "mongoose";

export interface CheckConflictOptions {
  assigneeId: string | mongoose.ObjectId;
  shiftId: string | mongoose.ObjectId;
  fromDate: string | Date;
  toDate: string | Date;
  schedulingId?: string | mongoose.ObjectId; // pass in update to exclude current record
}

export interface PopulatedShift {
  startTime: string;
  endTime: string;
}
