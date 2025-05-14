import { Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";

export const objectIdValidator = (req: Request, fieldName: string) =>
    z
        .string({
            required_error: req.t(`validation.${fieldName}_required`),
            invalid_type_error: req.t(`validation.${fieldName}_string`),
        })
        .length(24, req.t(`validation.${fieldName}_invalid`)) // MongoDB ObjectId is 24 hex chars
        .refine((val) => mongoose.Types.ObjectId.isValid(val), {
            message: req.t(`validation.${fieldName}_invalid`),
        });
