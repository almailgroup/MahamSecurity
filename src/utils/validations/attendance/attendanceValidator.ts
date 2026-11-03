import { z } from "zod";
import { Request } from "express";
import { ManualEntryActionType, UserType } from "../../enum";
import { objectIdValidator, uploadRelativePathValidator } from "../common/commonValidator";

const isSiteSupervisorRequest = (req: Request) =>
  Number((req.user as { userType?: number } | undefined)?.userType) === UserType.SITE_SUPERVISOR;

/** Required for a guard. A site supervisor may omit it. */
const punchImageField = (req: Request, messageKey: string) => {
  const image = uploadRelativePathValidator(req, messageKey);
  if (!isSiteSupervisorRequest(req)) return image;
  return z.preprocess(
    (value) => (value === null || (typeof value === "string" && value.trim() === "") ? undefined : value),
    image.optional()
  );
};

const attendanceCoordinatesField = (req: Request) => ({
  coordinates: z
    .array(z.number(), {
      required_error: req.t("validation.coordinates_required"),
      invalid_type_error: req.t("validation.coordinates_array_invalid"),
    })
    .length(2, req.t("validation.coordinates_length")),
});

const checkInValidator = (req: Request) =>
  z.object({
    schedulingId: objectIdValidator(req, "schedulingId"),
    checkInImage: punchImageField(req, "attendance.Check_in_image_required"),
    ...attendanceCoordinatesField(req),
    deviceInfo: z.string().optional(),
    address: z
      .string({
        invalid_type_error: req.t("validation.address_string"),
      })
      .min(2, req.t("validation.address_min"))
      .max(255, req.t("validation.address_max"))
      .optional(),
    city: z
      .string({
        invalid_type_error: req.t("validation.city_string"),
      })
      .min(2, req.t("validation.city_min"))
      .max(50, req.t("validation.city_max"))
      .optional(),
    state: z
      .string({
        invalid_type_error: req.t("validation.state_string"),
      })
      .min(2, req.t("validation.state_min"))
      .max(50, req.t("validation.state_max"))
      .optional(),
    country: z
      .string({
        invalid_type_error: req.t("validation.country_string"),
      })
      .min(2, req.t("validation.country_min"))
      .max(50, req.t("validation.country_max"))
      .optional(),
    street: z
      .string({
        invalid_type_error: req.t("validation.street_string"),
      })
      .min(2, req.t("validation.street_min"))
      .max(50, req.t("validation.street_max"))
      .optional(),
    zipcode: z
      .string({
        invalid_type_error: req.t("validation.zipcode_string"),
      })
      .min(4, { message: req.t("validation.zipcode_min") })
      .max(10, { message: req.t("validation.zipcode_max") })
      .regex(/^[0-9A-Za-z\s-]+$/, {
        message: req.t("validation.zipcode_format"),
      })
      .optional(),
  });

const checkOutValidator = (req: Request) =>
  z.object({
    attendanceId: objectIdValidator(req, "attendanceId"),
    checkOutImage: punchImageField(req, "attendance.Check_out_image_required"),
    ...attendanceCoordinatesField(req),
    deviceInfo: z.string().optional(),
    address: z
      .string({
        invalid_type_error: req.t("validation.address_string"),
      })
      .min(2, req.t("validation.address_min"))
      .max(255, req.t("validation.address_max"))
      .optional(),
    city: z
      .string({
        invalid_type_error: req.t("validation.city_string"),
      })
      .min(2, req.t("validation.city_min"))
      .max(50, req.t("validation.city_max"))
      .optional(),
    state: z
      .string({
        invalid_type_error: req.t("validation.state_string"),
      })
      .min(2, req.t("validation.state_min"))
      .max(50, req.t("validation.state_max"))
      .optional(),
    country: z
      .string({
        invalid_type_error: req.t("validation.country_string"),
      })
      .min(2, req.t("validation.country_min"))
      .max(50, req.t("validation.country_max"))
      .optional(),
    street: z
      .string({
        invalid_type_error: req.t("validation.street_string"),
      })
      .min(2, req.t("validation.street_min"))
      .max(50, req.t("validation.street_max"))
      .optional(),
    zipcode: z
      .string({
        invalid_type_error: req.t("validation.zipcode_string"),
      })
      .min(4, { message: req.t("validation.zipcode_min") })
      .max(10, { message: req.t("validation.zipcode_max") })
      .regex(/^[0-9A-Za-z\s-]+$/, {
        message: req.t("validation.zipcode_format"),
      })
      .optional(),
  });

const selfieVerificationValidator = (req: Request) =>
  z.object({
    attendanceId: objectIdValidator(req, "attendanceId"),
    selfieImage: z
      .string({
        required_error: req.t("validation.selfie_image_required"),
        invalid_type_error: req.t("validation.selfie_image_string"),
      })
      .min(1, req.t("validation.selfie_image_required"))
      .max(1024),
    latitude: z.number({
      required_error: req.t("validation.latitude_required"),
      invalid_type_error: req.t("validation.latitude_number"),
    }),
    longitude: z.number({
      required_error: req.t("validation.longitude_required"),
      invalid_type_error: req.t("validation.longitude_number"),
    }),
  });

// Validator for updating existing attendance
export const manualAttendanceUpdateValidator = (req: Request) =>
  z.object({
    type: z
      .number({ required_error: req.t("validation.type_required") })
      .int()
      .min(1)
      .max(2),
    attendanceId: objectIdValidator(req, "attendanceId"),
    date: z.string({ required_error: req.t("validation.date_required") }).date(),
    time: z
      .string({ required_error: req.t("validation.time_required") })
      .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, req.t("validation.time_format")),
  });

const isManualEntryActionType = (actionType: number) =>
  [
    ManualEntryActionType.PENALTY_DEDUCTION,
    ManualEntryActionType.HALF_DAY,
    ManualEntryActionType.ABSENT,
  ].includes(actionType);

// Validator for manual entry create/apply via POST /attendance/manual/create
export const manualAttendanceCreateValidator = (req: Request) =>
  z
    .object({
      guardId: objectIdValidator(req, "guardId"),
      schedulingId: objectIdValidator(req, "schedulingId"),
      date: z.string({ required_error: req.t("validation.date_required") }).date(),
      checkInTime: z.union([z.string(), z.undefined(), z.null()]).optional(),
      checkOutTime: z.union([z.string(), z.undefined(), z.null()]).optional(),
      actionType: z.coerce
        .number({
          required_error: req.t("attendance.Manual_entry_action_required"),
          invalid_type_error: req.t("validation.rejectionActionType_invalid"),
        })
        .refine(
          (value) => isManualEntryActionType(value),
          req.t("validation.rejectionActionType_invalid")
        ),
      penaltyAmount: z.coerce.number().optional().nullable(),
      reason: z.string().max(500).optional().nullable(),
      attendanceId: objectIdValidator(req, "attendanceId", true).nullable(),
    })
    .superRefine((data, ctx) => {
      const actionType = data.actionType;

      if (actionType !== ManualEntryActionType.ABSENT) {
        const checkIn = String(data.checkInTime ?? "").trim();
        const checkOut = String(data.checkOutTime ?? "").trim();
        if (!checkIn) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("attendance.At_least_one_time_required"),
            path: ["checkInTime"],
          });
        }
        if (!checkOut) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("attendance.At_least_one_time_required"),
            path: ["checkOutTime"],
          });
        }
      }

      if (actionType === ManualEntryActionType.PENALTY_DEDUCTION) {
        const penaltyAmount = Number(data.penaltyAmount ?? 0);
        if (!penaltyAmount || penaltyAmount <= 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("attendance.penaltyAmount_required"),
            path: ["penaltyAmount"],
          });
        }
      }

      const reason = String(data.reason ?? "").trim();
      if (!reason || reason.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("attendance.manual_entry_reason_required"),
          path: ["reason"],
        });
      }
    });

// Validator for check-in/check-out only (no manual entry action)
export const manualAttendanceTimesValidator = (req: Request) =>
  z.object({
    guardId: objectIdValidator(req, "guardId"),
    schedulingId: objectIdValidator(req, "schedulingId"),
    date: z.string({ required_error: req.t("validation.date_required") }).date(),
    checkInTime: z
      .string({ required_error: req.t("attendance.At_least_one_time_required") })
      .trim()
      .min(1, req.t("attendance.At_least_one_time_required")),
    checkOutTime: z
      .string({ required_error: req.t("attendance.At_least_one_time_required") })
      .trim()
      .min(1, req.t("attendance.At_least_one_time_required")),
  });

    // Manual attendance validator
// const manualAttendanceValidator = (req: Request) =>
//   z.object({
//     type: z
//       .number({ required_error: req.t("validation.type_required") })
//       .int()
//       .min(1)
//       .max(2),
//     guardId: objectIdValidator(req, "guardId"),
//     schedulingId: objectIdValidator(req, "schedulingId"),
//     attendanceId: objectIdValidator(req, "attendanceId"),
//     deviceInfo: z.string().optional(),
//     address: z
//       .string({
//         invalid_type_error: req.t("validation.address_string"),
//       })
//       .min(2, req.t("validation.address_min"))
//       .max(255, req.t("validation.address_max"))
//       .optional(),
//     city: z
//       .string({
//         invalid_type_error: req.t("validation.city_string"),
//       })
//       .min(2, req.t("validation.city_min"))
//       .max(50, req.t("validation.city_max"))
//       .optional(),
//     state: z
//       .string({
//         invalid_type_error: req.t("validation.state_string"),
//       })
//       .min(2, req.t("validation.state_min"))
//       .max(50, req.t("validation.state_max"))
//       .optional(),
//     country: z
//       .string({
//         invalid_type_error: req.t("validation.country_string"),
//       })
//       .min(2, req.t("validation.country_min"))
//       .max(50, req.t("validation.country_max"))
//       .optional(),
//     street: z
//       .string({
//         invalid_type_error: req.t("validation.street_string"),
//       })
//       .min(2, req.t("validation.street_min"))
//       .max(50, req.t("validation.street_max"))
//       .optional(),
//     zipcode: z
//       .string({
//         invalid_type_error: req.t("validation.zipcode_string"),
//       })
//       .min(4, { message: req.t("validation.zipcode_min") })
//       .max(10, { message: req.t("validation.zipcode_max") })
//       .regex(/^[0-9A-Za-z\s-]+$/, {
//         message: req.t("validation.zipcode_format"),
//       })
//       .optional(),
//     countryId: objectIdValidator(req, "countryId", true).optional(),
//     stateId: objectIdValidator(req, "stateId", true).optional(),
//     cityId: objectIdValidator(req, "cityId", true).optional(),
//     coordinates: z
//       .array(z.number(), {
//         invalid_type_error: req.t("validation.coordinates_array_invalid"),
//       })
//       .length(2, req.t("validation.coordinates_length"))
//       .optional(),
//     time: z.string().datetime().optional(),
//   });

export default {
  checkInValidator,
  checkOutValidator,
  selfieVerificationValidator,
  manualAttendanceUpdateValidator,
  manualAttendanceCreateValidator,
  manualAttendanceTimesValidator,
};
