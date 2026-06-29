import { z } from "zod";
import { Request } from "express";
import { Purpose } from "../../../models/visitorModel";
import { objectIdValidator } from "../common/commonValidator";
import { checkValidPhoneNumber } from "../../helper/commonHelper";

// Helper function to handle empty strings
const preprocessEmptyToUndefined = (val: unknown) =>
  val === "" || val === null ? undefined : val;

const preprocessBooleanOptional = (val: unknown) => {
  if (val === "" || val === null || val === undefined) return undefined;
  if (val === "true" || val === true) return true;
  if (val === "false" || val === false) return false;
  return val;
};

const vehicleItemSchema = (req: Request) =>
  z.object({
    vehicleNo: z.preprocess(
      preprocessEmptyToUndefined,
      z
        .string()
        .min(2, req.t("validation.vehicle_no_min"))
        .max(50, req.t("validation.vehicle_no_max"))
        .regex(/^[A-Za-z0-9]+$/, req.t("validation.vehicle_no_alphanumeric"))
    ),
    vehicleImage: z.preprocess(
      preprocessEmptyToUndefined,
      z.string().min(1, req.t("attendance.Check_in_image_required"))
    ),
  });

const validateVehiclesWhenRequired = (
  req: Request,
  data: { hasVehicle?: boolean; vehicles?: Array<{ vehicleNo?: string; vehicleImage?: string }> },
  ctx: z.RefinementCtx,
  requireVehicles: boolean
) => {
  const hasVehicle = data.hasVehicle !== false;

  if (!hasVehicle) {
    return;
  }

  if (requireVehicles && (!Array.isArray(data.vehicles) || data.vehicles.length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: req.t("validation.vehicle_no_required"),
      path: ["vehicles"],
    });
    return;
  }

  if (!Array.isArray(data.vehicles)) {
    return;
  }

  data.vehicles.forEach((vehicle, index) => {
    if (!vehicle?.vehicleNo?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.vehicle_no_required"),
        path: ["vehicles", index, "vehicleNo"],
      });
    }
    if (!vehicle?.vehicleImage?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("attendance.Check_in_image_required"),
        path: ["vehicles", index, "vehicleImage"],
      });
    }
  });
};

export const visitorValidator = (req: Request) =>
  z
    .object({
      site: z
        .string({
          required_error: req.t("validation.site_required"),
        })
        .min(2, req.t("validation.site_required")),
      name: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string({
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
      email: z.preprocess(
        preprocessEmptyToUndefined,
        z.string().trim().email(req.t("validation.invalid_email")).optional()
      ),
      checkIn: z.preprocess(
        (val) => {
          const processed = preprocessEmptyToUndefined(val);
          return processed ? new Date(processed as string) : undefined;
        },
        z
          .date({
            invalid_type_error: req.t("validation.checkIn_invalid"),
          })
          .optional()
      ),
      purpose: z.preprocess(
        preprocessEmptyToUndefined,
        z.nativeEnum(Purpose, {
          required_error: req.t("validation.purpose_required"),
          invalid_type_error: req.t("validation.purpose_invalid"),
        })
      ),
      civilIdImage: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string({
            required_error: req.t("attendance.Check_in_image_required"),
          })
          .min(1, req.t("attendance.Check_in_image_required"))
      ),
      hasVehicle: z.preprocess(preprocessBooleanOptional, z.boolean().optional()),
      vehicles: z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? undefined : val),
        z.array(vehicleItemSchema(req)).optional()
      ),
      notes: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string({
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
    })
    .superRefine((data, ctx) => {
      validateVehiclesWhenRequired(req, data, ctx, true);
    });

export const visitorUpdateValidator = (req: Request) =>
  z
    .object({
      visitorId: objectIdValidator(req, "visitorId"),
      name: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string({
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
      email: z.preprocess(
        preprocessEmptyToUndefined,
        z.string().trim().email(req.t("validation.invalid_email")).optional()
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
        z
          .date({
            invalid_type_error: req.t("validation.checkOut_invalid"),
          })
          .optional()
      ),
      purpose: z.preprocess(
        preprocessEmptyToUndefined,
        z.nativeEnum(Purpose, {
          required_error: req.t("validation.purpose_required"),
          invalid_type_error: req.t("validation.purpose_invalid"),
        })
      ),
      civilIdImage: z.preprocess(
        preprocessEmptyToUndefined,
        z.string().min(1, req.t("attendance.Check_in_image_required")).optional()
      ),
      hasVehicle: z.preprocess(preprocessBooleanOptional, z.boolean().optional()),
      vehicles: z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? undefined : val),
        z.array(vehicleItemSchema(req)).optional()
      ),
      notes: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string({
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
    })
    .superRefine((data, ctx) => {
      if (data.hasVehicle === false) {
        return;
      }

      const requireVehicles = data.hasVehicle === true;
      validateVehiclesWhenRequired(req, data, ctx, requireVehicles);
    });

export default {
  visitorValidator,
  visitorUpdateValidator,
};
