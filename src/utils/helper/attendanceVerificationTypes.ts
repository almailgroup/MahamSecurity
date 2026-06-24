export type AttendanceVerificationError = { ok: false; messageKey: string };

export type SelfieVerificationPayload = {
  imageUrl: string;
  latitude: number;
  longitude: number;
  capturedAt: Date;
};

/** @deprecated Use AttendanceVerificationError */
export type CheckInVerificationError = AttendanceVerificationError;
