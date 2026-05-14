import { z } from "zod";
import { Request } from "express";
import { Purpose } from "../../../models/visitorModel";
import { objectIdValidator } from "../common/commonValidator";
import { checkValidPhoneNumber } from "../../helper/commonHelper";

// Helper function to handle empty strings
const preprocessEmptyToUndefined = (val: unknown) =>
  val === "" || val === null ? undefined : val;

export const visitorValidator = (req: Request) =>
  z.object({
    site: z
      .string({
        required_error: req.t("validation.site_required"),
      })
      .min(2, req.t("validation.site_required")),
    name: z.preprocess(
      preprocessEmptyToUndefined,
      z.string({
        required_error: req.t("validation.name_required"),
      })
        .min(2, req.t("validation.name_min"))
        .max(255, req.t("validation.name_max"))
    ),
    mobile: z.preprocess(
      preprocessEmptyToUndefined,
      z.string({
        required_error: req.t("validation.mobile_required"),
      })
    ).superRefine(async (mobile, ctx: any) => {
      const phoneCheck = checkValidPhoneNumber(mobile);
      if (!phoneCheck) {
        ctx.addIssue({
          message: req.t("validation.mobile_invalid"),
        });
      }
    }),
    // checkIn: z.preprocess(
    //   (val) => {
    //     const processed = preprocessEmptyToUndefined(val);
    //     return processed ? new Date(processed as string) : undefined;
    //   },
    //   z.date({
    //     required_error: req.t("validation.checkIn_required"),
    //     invalid_type_error: req.t("validation.checkIn_invalid"),
    //   })
    // ),
    // checkOut: z.preprocess(
    //   (val) => {
    //     const processed = preprocessEmptyToUndefined(val);
    //     return processed ? new Date(processed as string) : undefined;
    //   },
    //   z.date({
    //     invalid_type_error: req.t("validation.checkOut_invalid"),
    //   }).optional()
    // ),
    purpose: z.preprocess(
      preprocessEmptyToUndefined,
      z.nativeEnum(Purpose, {
        required_error: req.t("validation.purpose_required"),
        invalid_type_error: req.t("validation.purpose_invalid"),
      })
    ),
    vehicleNo: z.preprocess(
      preprocessEmptyToUndefined,
      z.string()
        .min(2, req.t("validation.vehicle_no_min"))
        .max(50, req.t("validation.vehicle_no_max"))
        .regex(/^[A-Za-z0-9]+$/, req.t("validation.vehicle_no_alphanumeric"))
        .optional()
    ),
    notes: z.preprocess(
      preprocessEmptyToUndefined,
      z.string({
        required_error: req.t("validation.notes_required"),
      })
        .min(2, req.t("validation.notes_min"))
        .max(255, req.t("validation.notes_max"))
    ),
    civilId: z.preprocess(
      preprocessEmptyToUndefined,
      z
        .string()
        .min(8, req.t("validation.civil_id_min", { count: 8 }))
        .max(20, req.t("validation.civil_id_max", { count: 20 }))
        .regex(/^[A-Za-z0-9]+$/, req.t("validation.civil_id_format"))
        .optional()
    ),
    passportNumber: z.preprocess(
      preprocessEmptyToUndefined,
      z
        .string()
        .min(7, req.t("validation.passport_number_min", { count: 7 }))
        .max(10, req.t("validation.passport_number_max", { count: 10 }))
        .regex(/^[A-Za-z0-9]+$/, req.t("validation.passport_number_format"))
        .optional()
    ),
  });

export const visitorUpdateValidator = (req: Request) =>
  z.object({
    visitorId: objectIdValidator(req, "visitorId"),
    name: z.preprocess(
      preprocessEmptyToUndefined,
      z.string({
        required_error: req.t("validation.name_required"),
      })
        .min(2, req.t("validation.name_min"))
        .max(255, req.t("validation.name_max"))
    ),
    mobile: z.preprocess(
      preprocessEmptyToUndefined,
      z.string({
        required_error: req.t("validation.mobile_required"),
      })
    ),
    checkIn: z.preprocess(
      (val) => {
        const processed = preprocessEmptyToUndefined(val);
        return processed ? new Date(processed as string) : undefined;
      },
      z.date({
        required_error: req.t("validation.checkIn_required"),
        invalid_type_error: req.t("validation.checkIn_invalid"),
      })
    ),
    checkOut: z.preprocess(
      (val) => {
        const processed = preprocessEmptyToUndefined(val);
        return processed ? new Date(processed as string) : undefined;
      },
      z.date({
        invalid_type_error: req.t("validation.checkOut_invalid"),
      }).optional()
    ),
    purpose: z.preprocess(
      preprocessEmptyToUndefined,
      z.nativeEnum(Purpose, {
        required_error: req.t("validation.purpose_required"),
        invalid_type_error: req.t("validation.purpose_invalid"),
      })
    ),
    vehicleNo: z.preprocess(
      preprocessEmptyToUndefined,
      z.string()
        .min(2, req.t("validation.vehicle_no_min"))
        .max(50, req.t("validation.vehicle_no_max"))
        .regex(/^[A-Za-z0-9]+$/, req.t("validation.vehicle_no_alphanumeric"))
        .optional()
    ),
    notes: z.preprocess(
      preprocessEmptyToUndefined,
      z.string({
        required_error: req.t("validation.notes_required"),
      })
        .min(2, req.t("validation.notes_min"))
        .max(255, req.t("validation.notes_max"))
    ),
    civilId: z.preprocess(
      preprocessEmptyToUndefined,
      z
        .string()
        .min(8, req.t("validation.civil_id_min", { count: 8 }))
        .max(20, req.t("validation.civil_id_max", { count: 20 }))
        .regex(/^[A-Za-z0-9]+$/, req.t("validation.civil_id_format"))
        .optional()
    ),
    passportNumber: z.preprocess(
      preprocessEmptyToUndefined,
      z
        .string()
        .min(7, req.t("validation.passport_number_min", { count: 7 }))
        .max(10, req.t("validation.passport_number_max", { count: 10 }))
        .regex(/^[A-Za-z0-9]+$/, req.t("validation.passport_number_format"))
        .optional()
    ),
  });

export default {
  visitorValidator,
  visitorUpdateValidator
};