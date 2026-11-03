import { z } from "zod";
import { Request } from "express";
import { ProfileUpdateStatus } from "../../enum";
import { checkValidPhoneNumber } from "../../helper/commonHelper";
import { PERSON_NAME_PATTERN } from "../common/commonValidator";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId");

export const createProfileUpdateRequestValidator = (req: Request) =>
    z.object({
        name: z.string().trim()
            .min(2, req.t("validation.name_min"))
            .max(50, req.t("validation.name_max"))
            .regex(PERSON_NAME_PATTERN, req.t("validation.name_only_letters"))
            .optional(),
        email: z.string().trim()
            .email(req.t("validation.email_invalid"))
            .max(100, req.t("validation.email_max"))
            .optional(),
        mobile: z.string()
            .min(8, req.t("validation.phone_min"))
            .max(20, req.t("validation.phone_max"))
            .refine((val) => checkValidPhoneNumber(val), {
                message: req.t("validation.mobile_invalid"),
            })
            .optional(),
        profileImage: z.string().optional(),
        gender: z.enum(["male", "female", "other"], {
            invalid_type_error: req.t("validation.gender_enum"),
        }).optional(),
        dateOfBirth: z.preprocess((arg: any) => {
            if (typeof arg === "string" || arg instanceof Date) return new Date(arg);
            return arg;
        }, z.date())
            .refine((val) => val < new Date(), {
                message: req.t("validation.dateOfBirth_must_be_past"),
            })
            .optional(),
        height: z.preprocess((val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            return typeof val === "string" ? val.trim() : val;
        }, z.string()
            .regex(/^\d{1,3}(\.\d{1,2})?$/, req.t("validation.height_format"))
            .refine((val) => parseFloat(val) <= 300, req.t("validation.height_max"))
        ).optional(),
        weight: z.preprocess((val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            return typeof val === "string" ? val.trim() : val;
        }, z.string()
            .regex(/^\d{1,3}(\.\d{1,2})?$/, req.t("validation.weight_format"))
            .refine((val) => parseFloat(val) <= 500, req.t("validation.weight_max"))
        ).optional(),
        language: z.string().optional(),
        joinDate: z.preprocess((arg: any) => {
            if (typeof arg === "string" || arg instanceof Date) return new Date(arg);
            return arg;
        }, z.date()).optional(),
        nationalityId: objectId.optional().nullable(),
        civilId: z.preprocess((val) => {
            if (val === "" || val === undefined || val === null) return undefined;
            return typeof val === "string" ? val.trim() : val;
        }, z.string().regex(/^\d{1,12}$/, req.t("validation.civil_id_digits_max"))).optional(),
        civilIdExpiryDate: z.preprocess((arg: any) => {
            if (typeof arg === "string" || arg instanceof Date) return new Date(arg);
            return arg;
        }, z.date())
            .refine((val) => {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                return val >= today;
            }, {
                message: req.t("validation.date_past_not_allowed"),
            })
            .optional(),
        passportNumber: z.string()
            .min(5, req.t("validation.passport_number_min", { count: 5 }))
            .max(20, req.t("validation.passport_number_max", { count: 20 }))
            .regex(/^[A-Za-z0-9]+$/, req.t("validation.passport_number_format"))
            .optional(),
        passportExpiryDate: z.preprocess((arg: any) => {
            if (typeof arg === "string" || arg instanceof Date) return new Date(arg);
            return arg;
        }, z.date())
            .refine((val) => {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                return val >= today;
            }, {
                message: req.t("validation.date_past_not_allowed"),
            })
            .optional(),
        drivingLicence: z.string().trim()
            .min(5, req.t("validation.driving_licence_min"))
            .max(30, req.t("validation.driving_licence_max"))
            .regex(/^[A-Za-z0-9-]+$/, req.t("validation.driving_licence_format"))
            .optional().nullable(),
        drivingLicenceExpiryDate: z.preprocess((arg: any) => {
            if (typeof arg === "string" || arg instanceof Date) return new Date(arg);
            return arg;
        }, z.date())
            .refine((val) => {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                return val >= today;
            }, {
                message: req.t("validation.date_past_not_allowed"),
            })
            .optional().nullable(),
        presentAddress: z
            .object({
                fullAddress: z.string().max(255).optional(),
                country: z.string().max(100).optional(),
                state: z.string().max(100).optional(),
                city: z.string().max(100).optional(),
            })
            .optional(),
        presentAddressCountryId: objectId.optional().nullable(),
        presentAddressStateId: objectId.optional().nullable(),
        presentAddressCityId: objectId.optional().nullable(),
        permanentAddress: z
            .object({
                fullAddress: z.string().max(255).optional(),
                country: z.string().max(100).optional(),
                state: z.string().max(100).optional(),
                city: z.string().max(100).optional(),
            })
            .optional(),
        permanentAddressCountryId: objectId.optional().nullable(),
        permanentAddressStateId: objectId.optional().nullable(),
        permanentAddressCityId: objectId.optional().nullable(),
        qualification: z.string().trim()
            .min(2, req.t("validation.qualification_min"))
            .max(100, req.t("validation.qualification_max"))
            .optional().nullable(),
        experience: z.number()
            .min(0, req.t("validation.experience_min"))
            .max(60, req.t("validation.experience_max"))
            .refine(
                (val) => val === undefined || val === null || /^\d+(\.\d{1,2})?$/.test(String(val)),
                req.t("validation.experience_decimal")
            )
            .optional().nullable(),
    }).refine((data) => {
        const keys = Object.keys(data).filter(key => (data as any)[key] !== undefined);
        return keys.length > 0;
    }, {
        message: req.t("validation.no_fields_to_update"),
        path: [],
    }).superRefine((data, ctx) => {

        if (data.presentAddress?.country && !data.presentAddressCountryId) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: req.t("validation.presentAddressCountryId_required"),
                path: ["presentAddressCountryId"],
            });
        }
        if (data.presentAddress?.state && !data.presentAddressStateId) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: req.t("validation.presentAddressStateId_required"),
                path: ["presentAddressStateId"],
            });
        }
        if (data.presentAddress?.city && !data.presentAddressCityId) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: req.t("validation.presentAddressCityId_required"),
                path: ["presentAddressCityId"],
            });
        }

        if (data.permanentAddress?.country && !data.permanentAddressCountryId) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: req.t("validation.permanentAddressCountryId_required"),
                path: ["permanentAddressCountryId"],
            });
        }
        if (data.permanentAddress?.state && !data.permanentAddressStateId) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: req.t("validation.permanentAddressStateId_required"),
                path: ["permanentAddressStateId"],
            });
        }
        if (data.permanentAddress?.city && !data.permanentAddressCityId) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: req.t("validation.permanentAddressCityId_required"),
                path: ["permanentAddressCityId"],
            });
        }

        if (data.civilId?.trim() && !data.civilIdExpiryDate) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: req.t("validation.civil_id_expiry_required"),
                path: ["civilIdExpiryDate"],
            });
        }
    });

export const actionProfileUpdateRequestValidator = (req: Request) =>
    z.object({
        action: z
            .number({
                required_error: req.t("validation.action_required"),
                invalid_type_error: req.t("validation.invalid_action"),
            })
            .refine(
                (val) => [ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.REJECTED].includes(val),
                { message: req.t("validation.invalid_action") }
            ),
        rejectionReason: z.string().optional(),
    }).superRefine((data, ctx) => {
        if (data.action === ProfileUpdateStatus.REJECTED) {
            const reason = data.rejectionReason?.trim();
            if (!reason) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: req.t("validation.rejection_reason_required"),
                    path: ["rejectionReason"],
                });
            } else if (reason.length < 10) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: req.t("validation.rejectionReason_too_short"),
                    path: ["rejectionReason"],
                });
            } else if (reason.length > 250) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: req.t("validation.rejectionReason_too_long"),
                    path: ["rejectionReason"],
                });
            }
        }
    });

export default {
    createProfileUpdateRequestValidator,
    actionProfileUpdateRequestValidator,
};
