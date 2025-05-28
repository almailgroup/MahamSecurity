import { z } from "zod";
import { Request } from "express";
import { objectIdValidator } from "../common/commonValidator";
import { DailyAttendanceStatus } from "../../../utils/enum";

const updateDailyAttendanceStatusValidator = (req: Request) =>
  z.object({
    attendanceId: objectIdValidator(req, "attendanceId"),
    status: z.nativeEnum(DailyAttendanceStatus, {
      required_error: req.t("validation.status_required"),
      invalid_type_error: req.t("validation.status_invalid"),
    }),
    checkIn: z.string().datetime().optional(),
    checkOut: z.string().datetime().optional(),
    notes: z.string().optional(),
  });

export default {
  updateDailyAttendanceStatus: updateDailyAttendanceStatusValidator,
};
