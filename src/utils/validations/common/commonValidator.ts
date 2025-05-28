import { Request } from "express";
import { isEmpty } from "lodash";
import mongoose from "mongoose";
import { z } from "zod";

export const objectIdValidator = (req: Request, fieldName: string, isOptional: boolean = false) => {
  const baseValidator = z
    .string({
      required_error: req.t(`validation.${fieldName}_required`),
      invalid_type_error: req.t(`validation.${fieldName}_string`),
    })
    .refine((val) => {
      if (isEmpty(val)) return isOptional;
      return mongoose.Types.ObjectId.isValid(val);
    }, {
      message: req.t(`validation.${fieldName}_invalid`),
    });

  return isOptional ? baseValidator.optional() : baseValidator;
};

export const MINIMUM_AGE = 18;

export const validateMinimumAge = (dateString: string, minimumAge: number = MINIMUM_AGE) => {
  const dob = new Date(dateString);
  const today = new Date();
  const age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    return age - 1 >= minimumAge;
  }
  return age >= minimumAge;
};
