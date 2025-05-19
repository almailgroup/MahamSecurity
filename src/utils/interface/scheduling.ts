export interface CheckConflictOptions {
  guardId: string;
  shiftId: string;
  fromDate: string;
  schedulingId?: string; // pass in update to exclude current record
}