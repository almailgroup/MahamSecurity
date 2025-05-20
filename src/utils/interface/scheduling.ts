export interface CheckConflictOptions {
  guardId: string;
  shiftId: string;
  fromDate: string;
  toDate: string;
  schedulingId?: string; // pass in update to exclude current record
}

export interface PopulatedShift {
  startTime: string;
  endTime: string;
}