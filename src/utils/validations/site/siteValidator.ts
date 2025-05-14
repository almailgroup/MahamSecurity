import { z } from "zod";
import { Request } from "express";
import { objectIdValidator } from "../common/commonValidator";

const siteValidator = (req: Request) =>
    z.object({
        name: z.string({
            required_error: req.t("validation.name_required"),
            invalid_type_error: req.t("validation.name_string"),
        }).min(1, req.t("validation.name_min")).max(50, req.t("validation.name_max")),

        email: z.string({
            required_error: req.t("validation.email_required"),
            invalid_type_error: req.t("validation.email_string"),
        }).min(5, req.t("validation.email_min")).max(100, req.t("validation.email_max")),

        password: z
            .string({ required_error: req.t("validation.password_required") })
            .min(1, req.t("validation.password_required")),

        mobile: z.string({
            required_error: req.t("validation.phone_required"),
            invalid_type_error: req.t("validation.phone_string"),
        }).min(5, req.t("validation.phone_min")).max(20, req.t("validation.phone_max")),

        address: z.string({
            required_error: req.t("validation.address_required"),
            invalid_type_error: req.t("validation.address_string"),
        }).min(2, req.t("validation.address_min")).max(100, req.t("validation.address_max")),

        city: z.string({
            required_error: req.t("validation.city_required"),
            invalid_type_error: req.t("validation.city_string"),
        }).min(2, req.t("validation.city_min")).max(100, req.t("validation.city_max")),

        state: z.string({
            required_error: req.t("validation.state_required"),
            invalid_type_error: req.t("validation.state_string"),
        }).min(2, req.t("validation.state_min")).max(100, req.t("validation.state_max")),

        country: z.string({
            required_error: req.t("validation.country_required"),
            invalid_type_error: req.t("validation.country_string"),
        }).min(2, req.t("validation.country_min")).max(100, req.t("validation.country_max")),

        street: z
            .string({
                required_error: req.t("validation.street_required"),
                invalid_type_error: req.t("validation.street_string"),
            })
            .min(2, req.t("validation.street_min"))
            .max(100, req.t("validation.street_max")),

        zipcode: z.string({
            required_error: req.t("validation.zipcode_required"),
            invalid_type_error: req.t("validation.zipcode_string"),
        }).min(2, req.t("validation.zipcode_min")).max(100, req.t("validation.zipcode_max")),

        countryId: objectIdValidator(req, "countryId"),
        stateId: objectIdValidator(req, "stateId"),
        cityId: objectIdValidator(req, "cityId"),

        coordinates: z
            .array(z.number(), {
                required_error: req.t("validation.coordinates_required"),
                invalid_type_error: req.t("validation.coordinates_array_invalid"),
            })
            .length(2, req.t("validation.coordinates_length")),

    });

const siteUpdateValidator = (req: Request) =>
    z.object({
        siteId: z
            .string({
                required_error: req.t("validation.siteId_required"),
                invalid_type_error: req.t("validation.siteId_invalid_type"),
            })
            .min(24, req.t("validation.site_id_invalid"))
            .max(24, req.t("validation.site_id_invalid")),

        name: z
            .string({
                invalid_type_error: req.t("validation.name_string"),
            })
            .min(2, req.t("validation.name_min"))
            .max(100, req.t("validation.name_max"))
            .optional(),

        email: z
            .string({
                invalid_type_error: req.t("validation.email_string"),
            })
            .email(req.t("validation.email_invalid"))
            .min(5, req.t("validation.email_min"))
            .max(100, req.t("validation.email_max"))
            .optional(),

        mobile: z
            .string({
                invalid_type_error: req.t("validation.phone_string"),
            })
            .min(5, req.t("validation.phone_min"))
            .max(20, req.t("validation.phone_max"))
            .optional(),

        address: z
            .string({
                invalid_type_error: req.t("validation.address_string"),
            })
            .min(2, req.t("validation.address_min"))
            .max(100, req.t("validation.address_max"))
            .optional(),

        city: z
            .string({
                invalid_type_error: req.t("validation.city_string"),
            })
            .min(2, req.t("validation.city_min"))
            .max(100, req.t("validation.city_max"))
            .optional(),

        state: z
            .string({
                invalid_type_error: req.t("validation.state_string"),
            })
            .min(2, req.t("validation.state_min"))
            .max(100, req.t("validation.state_max"))
            .optional(),

        country: z
            .string({
                invalid_type_error: req.t("validation.country_string"),
            })
            .min(2, req.t("validation.country_min"))
            .max(100, req.t("validation.country_max"))
            .optional(),

        street: z
            .string({
                invalid_type_error: req.t("validation.street_string"),
            })
            .min(2, req.t("validation.street_min"))
            .max(100, req.t("validation.street_max"))
            .optional(),

        zipcode: z
            .string({
                invalid_type_error: req.t("validation.zipcode_string"),
            })
            .min(2, req.t("validation.zipcode_min"))
            .max(100, req.t("validation.zipcode_max"))
            .optional(),

        countryId: objectIdValidator(req, "countryId").optional(),
        stateId: objectIdValidator(req, "stateId").optional(),
        cityId: objectIdValidator(req, "cityId").optional(),

        coordinates: z
            .array(z.number(), {
                invalid_type_error: req.t("validation.coordinates_array_invalid"),
            })
            .length(2, req.t("validation.coordinates_length"))
            .optional(),
    });


export default {
    siteValidator,
    siteUpdateValidator
}