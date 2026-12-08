import { Request } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { objectIdValidator, PERSON_NAME_PATTERN, uploadRelativePathValidator } from "../common/commonValidator";
import {
    civilIdExpiryDateValidator,
    civilIdValidator,
    hasMobileSubscriberDigits,
    heightStringValidator,
    isIsoDateTime,
    isStrictYmdDate,
    notesValidator,
    optionalEmailValidator,
    optionalMobileValidator,
    passportExpiryDateValidator,
    passportNumberValidator,
    validateCivilIdExpiryWhenPresent,
    validateCivilIdOrPassportRequired,
    validateEmailOrMobileRequired,
    validatePassportExpiryWhenPresent,
    weekOffDaysValidator,
    weightStringValidator,
} from "../guard/guardTypeValidator";
import {
    emailExistsForOtherUser,
    getCompanyId,
    getUserContactInfo,
    mobileExistsForOtherUser,
} from "../../helper/userHelper";
import { checkValidPhoneNumber } from "../../helper/commonHelper";
import {
    areAssignableCompanySites,
    isSiteLeavePolicyForCompany,
    supervisorNumberExistsInCompany,
} from "../../helper/siteSupervisorHelper";

const siteSupervisorFields = (req: Request) => ({
    name: z
        .string({
            required_error: req.t("validation.name_required"),
            invalid_type_error: req.t("validation.name_string"),
        })
        .min(2, req.t("validation.name_min"))
        .max(50, req.t("validation.name_max"))
        .regex(PERSON_NAME_PATTERN, req.t("validation.name_only_letters")),

    email: optionalEmailValidator(req),

    mobile: optionalMobileValidator(req),

    supervisorNumber: z.preprocess(
        (val) => (val === undefined || val === null || String(val).trim() === "" ? undefined : String(val).trim()),
        z
            .string({ invalid_type_error: req.t("validation.guardNumber_string") })
            .max(30, req.t("validation.guardNumber_max"))
            .regex(/^[A-Za-z0-9-]+$/, req.t("validation.guardNumber_format"))
            .optional()
    ),

    gender: z.enum(["male", "female", "other"], {
        required_error: req.t("validation.gender_required"),
        invalid_type_error: req.t("validation.gender_enum"),
    }),

    dateOfBirth: z
        .string({
            required_error: req.t("validation.dateOfBirth_required"),
            invalid_type_error: req.t("validation.dateOfBirth_invalid_type"),
        })
        .min(1, req.t("validation.dateOfBirth_required"))
        .refine((val) => !isNaN(Date.parse(val)), { message: req.t("validation.dateOfBirth_invalid") })
        .refine((val) => new Date(val) < new Date(), { message: req.t("validation.dateOfBirth_must_be_past") }),

    height: heightStringValidator(req),
    weight: weightStringValidator(req),

    joinDate: z
        .string({ required_error: req.t("validation.join_date_required") })
        .refine((val) => isStrictYmdDate(val) || isIsoDateTime(val), {
            message: req.t("validation.join_date_invalid"),
        }),

    address: z
        .string({
            required_error: req.t("validation.address_required"),
            invalid_type_error: req.t("validation.address_string"),
        })
        .min(2, req.t("validation.address_min"))
        .max(255, req.t("validation.address_max")),

    country: z
        .string({ invalid_type_error: req.t("validation.country_string") })
        .max(50, req.t("validation.country_max"))
        .optional(),
    state: z.string().max(50).optional(),
    city: z.string().max(50).optional(),

    notes: notesValidator(req),
    weekOffDays: weekOffDaysValidator(req),
    profileImage: uploadRelativePathValidator(req, "guard.Profile_image_required").optional().nullable(),

    countryId: objectIdValidator(req, "countryId"),
    stateId: objectIdValidator(req, "stateId", true),
    cityId: objectIdValidator(req, "cityId", true),
    nationality: objectIdValidator(req, "nationality"),

    civilId: civilIdValidator(req),
    civilIdExpiryDate: civilIdExpiryDateValidator(req),
    passportNumber: passportNumberValidator(req).optional(),
    passportExpiryDate: passportExpiryDateValidator(req).optional(),

    drivingLicence: z
        .string()
        .trim()
        .min(5, req.t("validation.driving_licence_min"))
        .max(30, req.t("validation.driving_licence_max"))
        .regex(/^[A-Za-z0-9-]+$/, req.t("validation.driving_licence_format"))
        .optional()
        .nullable(),
    drivingLicenceExpiryDate: z
        .string()
        .refine((val) => !isNaN(Date.parse(val)), { message: req.t("validation.driving_licence_expiry_invalid") })
        .optional()
        .nullable(),

    presentAddress: z
        .object({
            fullAddress: z.string().max(255).optional(),
            country: z.string().max(100).optional(),
            state: z.string().max(100).optional(),
            city: z.string().max(100).optional(),
            street: z.string().max(255).optional(),
            zipCode: z.string().max(20).optional(),
        })
        .optional()
        .nullable(),
    presentAddressCountryId: objectIdValidator(req, "presentAddressCountryId", true).optional().nullable(),
    presentAddressStateId: objectIdValidator(req, "presentAddressStateId", true).optional().nullable(),
    presentAddressCityId: objectIdValidator(req, "presentAddressCityId", true).optional().nullable(),
    isPresentSameAsPermanent: z
        .boolean({ invalid_type_error: req.t("validation.isPresentSameAsPermanent_invalid_type") })
        .optional(),

    qualification: z
        .string()
        .trim()
        .min(2, req.t("validation.qualification_min"))
        .max(100, req.t("validation.qualification_max"))
        .optional()
        .nullable(),
    experience: z
        .number({ invalid_type_error: req.t("validation.experience_number") })
        .min(0, req.t("validation.experience_min"))
        .max(60, req.t("validation.experience_max"))
        .optional()
        .nullable(),

    siteManagementIds: z
        .array(z.string(), {
            required_error: req.t("siteSupervisor.Site_required"),
            invalid_type_error: req.t("siteSupervisor.Site_required"),
        })
        .min(1, req.t("siteSupervisor.Site_required")),

    leavePolicyId: objectIdValidator(req, "leavePolicyId"),
});

type SiteSupervisorRefineData = {
    email?: string;
    mobile?: string;
    civilId?: string;
    civilIdExpiryDate?: Date;
    passportNumber?: string;
    passportExpiryDate?: Date;
    supervisorNumber?: string;
    siteManagementIds: string[];
    leavePolicyId: string;
};

const refineSiteSupervisor = async (
    req: Request,
    data: SiteSupervisorRefineData,
    ctx: z.RefinementCtx,
    siteSupervisorId?: string
) => {
    validateEmailOrMobileRequired(req, data, ctx);
    validateCivilIdOrPassportRequired(req, data, ctx);
    validateCivilIdExpiryWhenPresent(req, data, ctx);
    validatePassportExpiryWhenPresent(req, data, ctx);

    const companyId = String(await getCompanyId(req));
    const currentUser =
        siteSupervisorId && Types.ObjectId.isValid(siteSupervisorId)
            ? await getUserContactInfo(siteSupervisorId)
            : null;

    if (data.email) {
        const unchanged =
            !!currentUser?.email && currentUser.email.trim().toLowerCase() === data.email.trim().toLowerCase();
        if (!unchanged && (await emailExistsForOtherUser(data.email, siteSupervisorId))) {
            ctx.addIssue({ path: ["email"], code: z.ZodIssueCode.custom, message: req.t("validation.email_already_exist") });
        }
    }

    if (hasMobileSubscriberDigits(data.mobile)) {
        const normalize = (value: string) => value.replace(/\s+/g, "");
        const unchanged = !!currentUser?.mobile && normalize(currentUser.mobile) === normalize(data.mobile!);
        if (!unchanged && (await mobileExistsForOtherUser(data.mobile!, siteSupervisorId))) {
            ctx.addIssue({ path: ["mobile"], code: z.ZodIssueCode.custom, message: req.t("validation.mobile_already_exist") });
        }
        if (!checkValidPhoneNumber(data.mobile!)) {
            ctx.addIssue({ path: ["mobile"], code: z.ZodIssueCode.custom, message: req.t("validation.mobile_invalid") });
        }
    }

    if (data.supervisorNumber && (await supervisorNumberExistsInCompany(companyId, data.supervisorNumber, siteSupervisorId))) {
        ctx.addIssue({
            path: ["supervisorNumber"],
            code: z.ZodIssueCode.custom,
            message: req.t("siteSupervisor.Supervisor_number_already_exists"),
        });
    }

    if (
        data.siteManagementIds?.length &&
        !(await areAssignableCompanySites(companyId, data.siteManagementIds, siteSupervisorId))
    ) {
        ctx.addIssue({
            path: ["siteManagementIds"],
            code: z.ZodIssueCode.custom,
            message: req.t("siteSupervisor.Site_not_found"),
        });
    }

    if (data.leavePolicyId && !(await isSiteLeavePolicyForCompany(companyId, data.leavePolicyId))) {
        ctx.addIssue({
            path: ["leavePolicyId"],
            code: z.ZodIssueCode.custom,
            message: req.t("siteSupervisor.Leave_policy_not_found"),
        });
    }
};

const siteSupervisorValidator = (req: Request) =>
    z
        .object({
            ...siteSupervisorFields(req),
            password: z
                .string({
                    required_error: req.t("validation.password_required"),
                    invalid_type_error: req.t("validation.password_string"),
                })
                .min(8, req.t("validation.password_min"))
                .max(20, req.t("validation.password_max"))
                .regex(
                    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,20}$/,
                    req.t("validation.password_complexity")
                ),
        })
        .superRefine(async (data, ctx) => {
            await refineSiteSupervisor(req, data as unknown as SiteSupervisorRefineData, ctx);
        });

const siteSupervisorUpdateValidator = (req: Request) =>
    z
        .object({
            siteSupervisorId: objectIdValidator(req, "siteSupervisorId"),
            ...siteSupervisorFields(req),
            removeDocument: z.array(z.string()).optional(),
        })
        .superRefine(async (data, ctx) => {
            await refineSiteSupervisor(
                req,
                data as unknown as SiteSupervisorRefineData,
                ctx,
                data.siteSupervisorId
            );
        });

export default {
    siteSupervisorValidator,
    siteSupervisorUpdateValidator,
};
