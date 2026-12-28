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

  return isOptional ? baseValidator.optional() : baseValidator  ;
};

/** Relative path returned by upload API (e.g. profile/image_123.jpg). */
export const uploadRelativePathValidator = (req: Request, requiredMessageKey: string) =>
  z
    .string({
      required_error: req.t(requiredMessageKey),
      invalid_type_error: req.t(requiredMessageKey),
    })
    .trim()
    .min(1, req.t(requiredMessageKey))
    .refine((val) => !val.includes("..") && !val.startsWith("/") && !val.startsWith("\\"), {
      message: req.t("guard.Invalid_profile_image_path"),
    });

/**
 * Person names: letters from any script (English, Gujarati, Hindi, Arabic, and others),
 * spaces and hyphens ("Al-Sabah"), with at least one letter. Combining marks cover vowel
 * signs such as the one in રમેશ. Digits and other special characters are rejected, and a
 * name never starts with a hyphen, so it can't be read as a formula when exported to Excel.
 */
export const PERSON_NAME_PATTERN = /^(?!\s*-)(?=.*\p{L})[\p{L}\p{M}\s-]+$/u;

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

export const hasValidCivilIdExpiryDate = (value: unknown): boolean => {
  if (value === undefined || value === null || value === "") return false;
  const parsed = value instanceof Date ? value : new Date(String(value).trim());
  return !Number.isNaN(parsed.getTime());
};

export const requiresCivilIdExpiryDate = (civilId: unknown, civilIdExpiryDate: unknown): boolean => {
  const trimmedCivilId = typeof civilId === "string" ? civilId.trim() : "";
  return Boolean(trimmedCivilId) && !hasValidCivilIdExpiryDate(civilIdExpiryDate);
};
