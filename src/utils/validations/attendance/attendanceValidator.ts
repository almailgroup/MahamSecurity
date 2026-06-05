import { z } from "zod";
import { Request } from "express";
import { objectIdValidator, uploadRelativePathValidator } from "../common/commonValidator";

const checkInValidator = (req: Request) =>
  z.object({
    schedulingId: objectIdValidator(req, "schedulingId"),
    checkInImage: uploadRelativePathValidator(req, "attendance.Check_in_image_required"),
    latitude: z.number({
      required_error: req.t("validation.latitude_required"),
      invalid_type_error: req.t("validation.latitude_number"),
    }),
    longitude: z.number({
      required_error: req.t("validation.longitude_required"),
      invalid_type_error: req.t("validation.longitude_number"),
    }),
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
    // countryId: objectIdValidator(req, "countryId", true).optional(),
    // stateId: objectIdValidator(req, "stateId", true).optional(),
    // cityId: objectIdValidator(req, "cityId", true).optional(),
    coordinates: z
      .array(z.number(), {
        invalid_type_error: req.t("validation.coordinates_array_invalid"),
      })
      .length(2, req.t("validation.coordinates_length"))
      .optional(),
  });

const checkOutValidator = (req: Request) =>
  z.object({
    attendanceId: objectIdValidator(req, "attendanceId"),
    checkOutImage: uploadRelativePathValidator(req, "attendance.Check_out_image_required"),
    latitude: z.number({
      required_error: req.t("validation.latitude_required"),
      invalid_type_error: req.t("validation.latitude_number"),
    }),
    longitude: z.number({
      required_error: req.t("validation.longitude_required"),
      invalid_type_error: req.t("validation.longitude_number"),
    }),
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
    // countryId: objectIdValidator(req, "countryId", true).optional(),
    // stateId: objectIdValidator(req, "stateId", true).optional(),
    // cityId: objectIdValidator(req, "cityId", true).optional(),
    coordinates: z
      .array(z.number(), {
        invalid_type_error: req.t("validation.coordinates_array_invalid"),
      })
      .length(2, req.t("validation.coordinates_length"))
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
    z
      .object({
        type: z
          .number({ required_error: req.t("validation.type_required") })
          .int()
          .min(1)
          .max(2),
        attendanceId: objectIdValidator(req, "attendanceId"),
        date: z.string().date().optional(),
        time: z
        .string({ required_error: req.t("validation.time_required") })
        .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, req.t("validation.time_format"))
      })
    // .superRefine(async (data, ctx) => {
    //   if (data.type === 2) {
    //     // For check-out
    //     const attendance = await Attendance.findOne({
    //       _id: data.attendanceId,
    //       isDeleted: 0,
    //     });

    //     if (!attendance) return false;

    //     if (data.time) {
    //       // Validate check-out time is after check-in time
    //       if (moment(data.time).isBefore(moment(attendance.checkIn))) {
    //         ctx.addIssue({
    //           code: z.ZodIssueCode.custom,
    //           message: req.t("validation.checkout_after_checkin"),
    //           path: ["time"],
    //         });
    //       }
    //     }
    //   }
    //   return true;
    // });

// Validator for creating new manual attendance
export const manualAttendanceCreateValidator = (req: Request) =>
  z
    .object({
      guardId: objectIdValidator(req, "guardId"),
      schedulingId: objectIdValidator(req, "schedulingId"),
      date: z.string().date().optional(),
      checkInTime: z
      .string({ required_error: req.t("validation.time_required") })
      .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, req.t("validation.time_format")),
      checkOutTime: z
      .string({ required_error: req.t("validation.time_required") })
      .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, req.t("validation.time_format")),
    })
    // .superRefine((data, ctx) => {
    //   // If both times are provided, validate check-out is after check-in
    //   if (data.checkInTime && data.checkOutTime) {
    //     if (moment(data.checkOutTime).isBefore(moment(data.checkInTime))) {
    //       ctx.addIssue({
    //         code: z.ZodIssueCode.custom,
    //         message: req.t("validation.checkout_after_checkin"),
    //         path: ["checkOutTime"],
    //       });
    //     }
    //   }
    //   return true;
    // });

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
};
