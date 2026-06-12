import { z } from "zod";
import { Request } from "express";
import { ProfileUpdateStatus } from "../../enum";

export const createProfileUpdateRequestValidator = (req: Request) =>
    z.object({
        name: z.string().min(2, req.t("validation.name_min")).optional(),
        email: z.string().email(req.t("validation.email_invalid")).optional(),
        mobile: z.string().min(5, req.t("validation.mobile_min")).optional(),
        profileImage: z.string().optional(),
        gender: z.string().optional(),
        dateOfBirth: z.preprocess((arg: any) => {
            if (typeof arg === "string" || arg instanceof Date) return new Date(arg);
            return arg;
        }, z.date()).optional(),
        height: z.string().optional(),
        weight: z.string().optional(),
        language: z.string().optional(),
        joinDate: z.preprocess((arg: any) => {
            if (typeof arg === "string" || arg instanceof Date) return new Date(arg);
            return arg;
        }, z.date()).optional(),
        nationalityId: z.string().optional().nullable(),
        civilId: z.string().optional(),
        civilIdExpiryDate: z.preprocess((arg: any) => {
            if (typeof arg === "string" || arg instanceof Date) return new Date(arg);
            return arg;
        }, z.date()).optional(),
        passportNumber: z.string().optional(),
        passportExpiryDate: z.preprocess((arg: any) => {
            if (typeof arg === "string" || arg instanceof Date) return new Date(arg);
            return arg;
        }, z.date()).optional(),
        drivingLicence: z.string().optional(),
        drivingLicenceExpiryDate: z.preprocess((arg: any) => {
            if (typeof arg === "string" || arg instanceof Date) return new Date(arg);
            return arg;
        }, z.date()).optional(),
        presentAddress: z
            .object({
                fullAddress: z.string().optional(),
                country: z.string().optional(),
                state: z.string().optional(),
                city: z.string().optional(),
                street: z.string().optional(),
                zipCode: z.string().optional(),
            })
            .optional(),
        presentAddressCountryId: z.string().optional().nullable(),
        presentAddressStateId: z.string().optional().nullable(),
        presentAddressCityId: z.string().optional().nullable(),
        permanentAddress: z
            .object({
                fullAddress: z.string().optional(),
                displayAddress: z.string().optional(),
                country: z.string().optional(),
                state: z.string().optional(),
                city: z.string().optional(),
                street: z.string().optional(),
                zipCode: z.string().optional(),
            })
            .optional(),
        permanentAddressCountryId: z.string().optional().nullable(),
        permanentAddressStateId: z.string().optional().nullable(),
        permanentAddressCityId: z.string().optional().nullable(),
        qualification: z.string().optional(),
        experience: z.number().optional(),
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
        if (data.action === ProfileUpdateStatus.REJECTED && (!data.rejectionReason || !data.rejectionReason.trim())) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: req.t("validation.rejection_reason_required"),
                path: ["rejectionReason"],
            });
        }
    });

export default {
    createProfileUpdateRequestValidator,
    actionProfileUpdateRequestValidator,
};
